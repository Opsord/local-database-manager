package core

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

// PodmanProvider implements RuntimeProvider for the Podman runtime engine.
type PodmanProvider struct {
	projectRoot           string
	healthOverride        func(context.Context) EngineHealth
	mu                    sync.Mutex
	cgroupMemoryChecked   bool
	cgroupMemorySupported bool
}

// NewPodmanProvider creates a new PodmanProvider configured for projectRoot.
func NewPodmanProvider(projectRoot string) *PodmanProvider {
	return &PodmanProvider{projectRoot: projectRoot}
}

// Name returns the provider name.
func (p *PodmanProvider) Name() string {
	return "podman"
}

// Health checks if Podman is installed and running.
func (p *PodmanProvider) Health(ctx context.Context) EngineHealth {
	if p.healthOverride != nil {
		return p.healthOverride(ctx)
	}
	if _, err := exec.LookPath("podman"); err != nil {
		return EngineNotInstalled
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "podman", "info")
	cmd.Stdout = io.Discard
	cmd.Stderr = io.Discard
	if err := cmd.Run(); err != nil {
		return EngineOffline
	}
	return EngineOnline
}

// StartDaemon starts the Podman machine if offline.
func (p *PodmanProvider) StartDaemon(ctx context.Context) error {
	health := p.Health(ctx)
	if health == EngineOnline {
		return nil
	}
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: podman", ErrEngineNotInstalled)
	}

	slog.Info("Starting Podman machine")
	cmdCtx, cancel := context.WithTimeout(ctx, engineStartTimeout)
	defer cancel()

	if p.repairPodmanDefaultConnection(cmdCtx) {
		return nil
	}

	stderr, err := p.execPodmanMachine(cmdCtx, "start")
	if err != nil {
		if p.Health(cmdCtx) == EngineOnline {
			return nil
		}
		if isPodmanMachineAlreadyRunning(stderr) {
			_, _ = p.execPodmanMachine(cmdCtx, "stop")
			if p.Health(cmdCtx) == EngineOnline {
				return nil
			}
			stderr, err = p.execPodmanMachine(cmdCtx, "start")
			if err != nil {
				if p.Health(cmdCtx) == EngineOnline {
					return nil
				}
				return fmt.Errorf("%w: podman machine restart after stuck state: %v (%s)", ErrEngineStartFailed, err, stderr)
			}
		} else {
			return fmt.Errorf("%w: podman machine start: %v (%s)", ErrEngineStartFailed, err, stderr)
		}
	}

	if !p.repairPodmanDefaultConnection(cmdCtx) {
		waitErr := waitUntilEngineOnline(cmdCtx, p.Health, "podman")
		if waitErr != nil && !p.repairPodmanDefaultConnection(cmdCtx) {
			return waitErr
		}
	}
	return nil
}

// StopDaemon stops the Podman machine if online.
func (p *PodmanProvider) StopDaemon(ctx context.Context) error {
	health := p.Health(ctx)
	if health == EngineOffline {
		return nil
	}
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: podman", ErrEngineNotInstalled)
	}

	slog.Info("Stopping Podman machine")
	cmdCtx, cancel := context.WithTimeout(ctx, engineStartTimeout)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "podman", "machine", "stop")
	var stderr bytes.Buffer
	cmd.Stdout = io.Discard
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		if p.Health(context.Background()) != EngineOnline {
			return nil
		}
		return fmt.Errorf("%w: podman machine stop: %v (%s)", ErrEngineStartFailed, err, strings.TrimSpace(stderr.String()))
	}
	return waitUntilEngineOffline(cmdCtx, p.Health, "podman")
}

// Start launches the database container via rootless podman run.
func (p *PodmanProvider) Start(ctx context.Context, inst *DatabaseInstance) error {
	health := p.Health(ctx)
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: podman", ErrEngineNotInstalled)
	}
	if health == EngineOffline {
		return fmt.Errorf("%w: podman daemon is not running", ErrEngineOffline)
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()

	slog.Info("Starting Podman instance", "name", inst.Name, "container", inst.ContainerName)

	p.removeStaleRootfulContainer(cmdCtx, inst.ContainerName)

	args, err := p.buildPodmanRunArgs(inst)
	if err != nil {
		return err
	}

	if !p.supportsCgroupMemory(cmdCtx) {
		slog.Warn("Podman host does not support cgroup memory controller; launching without --memory flag", "instance", inst.Name)
		args = removeFlagWithValue(args, "--memory")
	}

	cmd := hiddenCommandContext(cmdCtx, "podman", args...)
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf
	if err := cmd.Run(); err != nil {
		stderr := errBuf.String()
		if strings.Contains(stderr, "memory.max") {
			slog.Warn("OCI runtime failed on memory.max; retrying without memory limit", "instance", inst.Name)
			p.mu.Lock()
			p.cgroupMemoryChecked = true
			p.cgroupMemorySupported = false
			p.mu.Unlock()

			retryArgs := removeFlagWithValue(args, "--memory")
			retryCmd := hiddenCommandContext(cmdCtx, "podman", retryArgs...)
			var retryErrBuf bytes.Buffer
			retryCmd.Stderr = &retryErrBuf
			if retryErr := retryCmd.Run(); retryErr != nil {
				return ParseComposeError(retryErrBuf.String(), retryErr)
			}
			return nil
		}
		slog.Error("Failed to start Podman instance", "name", inst.Name, "error", err, "stderr", stderr)
		return ParseComposeError(stderr, err)
	}

	return nil
}

// Stop stops and removes the container via podman rm -f.
func (p *PodmanProvider) Stop(ctx context.Context, inst *DatabaseInstance) error {
	cmdCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	slog.Info("Stopping Podman instance", "name", inst.Name, "container", inst.ContainerName)

	if err := p.stopPodmanContainer(cmdCtx, inst); err != nil {
		slog.Error("Failed to stop Podman instance", "name", inst.Name, "error", err)
		return err
	}

	return nil
}

// DownVolumes stops the container and removes volumes via podman volume rm -f.
func (p *PodmanProvider) DownVolumes(ctx context.Context, inst *DatabaseInstance) error {
	cmdCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	slog.Info("Purging Podman instance volumes", "name", inst.Name, "container", inst.ContainerName)

	if err := p.purgePodmanContainer(cmdCtx, inst); err != nil {
		slog.Error("Failed to purge Podman instance", "name", inst.Name, "error", err)
		return err
	}

	return nil
}

// CheckStatus checks if the container is running and if the port is open.
func (p *PodmanProvider) CheckStatus(ctx context.Context, inst *DatabaseInstance) ContainerStatus {
	cmdCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "podman", "ps", "--filter", fmt.Sprintf("name=^/%s$|^%s$", inst.ContainerName, inst.ContainerName), "--format", "{{.State}}")
	var outBuf bytes.Buffer
	cmd.Stdout = &outBuf

	if err := cmd.Run(); err != nil {
		return StatusStopped
	}

	output := strings.ToLower(strings.TrimSpace(outBuf.String()))
	if strings.Contains(output, "running") || strings.Contains(output, "up") {
		if isTCPPortReady(inst.Port) {
			return StatusReady
		}
		return StatusStarting
	}
	return StatusStopped
}

// GetStats returns container CPU and memory usage stats.
func (p *PodmanProvider) GetStats(ctx context.Context, inst *DatabaseInstance) ContainerStats {
	if inst.Status == StatusStopped {
		return ContainerStats{CPU: "-", Memory: "-"}
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "podman", "stats", "--no-stream", "--format", "{{.CPUPerc}}\t{{.MemUsage}}", inst.ContainerName)
	var outBuf bytes.Buffer
	cmd.Stdout = &outBuf

	if err := cmd.Run(); err != nil {
		return ContainerStats{CPU: "-", Memory: "-"}
	}

	res := strings.TrimSpace(outBuf.String())
	if res == "" {
		return ContainerStats{CPU: "-", Memory: "-"}
	}

	parts := strings.Split(res, "\t")
	cpu := "-"
	mem := "-"
	if len(parts) > 0 && strings.TrimSpace(parts[0]) != "" {
		cpu = strings.TrimSpace(parts[0])
	}
	if len(parts) > 1 && strings.TrimSpace(parts[1]) != "" {
		mem = strings.TrimSpace(parts[1])
	}

	return ContainerStats{CPU: cpu, Memory: mem}
}

// GetMemoryUsage returns container memory usage stats.
func (p *PodmanProvider) GetMemoryUsage(ctx context.Context, inst *DatabaseInstance) string {
	return p.GetStats(ctx, inst).Memory
}

// LogsCommand prepares a command for streaming container logs.
func (p *PodmanProvider) LogsCommand(inst *DatabaseInstance) *exec.Cmd {
	return hiddenCommand("podman", "logs", "--tail=100", "-f", inst.ContainerName)
}

// supportsCgroupMemory checks whether the Podman host has the cgroup memory controller enabled.
func (p *PodmanProvider) supportsCgroupMemory(ctx context.Context) bool {
	p.mu.Lock()
	if p.cgroupMemoryChecked {
		res := p.cgroupMemorySupported
		p.mu.Unlock()
		return res
	}
	p.mu.Unlock()

	cmdCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "podman", "info", "--format", "{{json .Host.CgroupControllers}}")
	out, err := cmd.Output()
	supported := false
	if err == nil {
		var controllers []string
		if jsonErr := json.Unmarshal(out, &controllers); jsonErr == nil {
			for _, c := range controllers {
				if strings.EqualFold(c, "memory") {
					supported = true
					break
				}
			}
		}
	}

	p.mu.Lock()
	p.cgroupMemoryChecked = true
	p.cgroupMemorySupported = supported
	p.mu.Unlock()
	return supported
}

func removeFlagWithValue(args []string, flag string) []string {
	res := make([]string, 0, len(args))
	for i := 0; i < len(args); i++ {
		if args[i] == flag {
			if i+1 < len(args) {
				i++ // skip value
			}
			continue
		}
		res = append(res, args[i])
	}
	return res
}

func parseMemoryMB(mem string) string {
	mem = strings.TrimSpace(strings.ToUpper(mem))
	if strings.HasSuffix(mem, "M") || strings.HasSuffix(mem, "MB") {
		num := strings.TrimSuffix(strings.TrimSuffix(mem, "MB"), "M")
		if n, err := strconv.Atoi(num); err == nil && n > 0 {
			return strconv.Itoa(n)
		}
	}
	if strings.HasSuffix(mem, "G") || strings.HasSuffix(mem, "GB") {
		num := strings.TrimSuffix(strings.TrimSuffix(mem, "GB"), "G")
		if n, err := strconv.Atoi(num); err == nil && n > 0 {
			return strconv.Itoa(n * 1024)
		}
	}
	return ""
}

// buildPodmanRunArgs builds `podman run` args for an instance.
func (p *PodmanProvider) buildPodmanRunArgs(inst *DatabaseInstance) ([]string, error) {
	name := strings.TrimSpace(inst.ContainerName)
	if name == "" {
		return nil, fmt.Errorf("container name is required")
	}
	if inst.Port <= 0 {
		return nil, fmt.Errorf("host port is required")
	}

	args := []string{
		"run", "-d", "--replace",
		"--name", name,
		"--restart", "unless-stopped",
	}
	if mem := strings.TrimSpace(inst.MemoryLimit); mem != "" {
		args = append(args, "--memory", mem)
	}

	switch inst.EngineType {
	case "sqlserver":
		vol := strings.TrimSpace(inst.Volume)
		if vol == "" {
			vol = "mssqldata"
		}
		image := SQLServerImageForVersion(inst.Version)
		if inst.RawEnv != nil && strings.TrimSpace(inst.RawEnv["SQLSERVER_IMAGE"]) != "" {
			image = strings.TrimSpace(inst.RawEnv["SQLSERVER_IMAGE"])
		}
		engineDir := filepath.Join(p.projectRoot, "engines", "sql-server")
		args = append(args,
			"-e", "ACCEPT_EULA=Y",
			"-e", "MSSQL_PID=Developer",
			"-e", "MSSQL_SA_PASSWORD="+inst.Password,
			"-e", "SA_PASSWORD="+inst.Password,
			"-e", "SQLSERVER_DB="+inst.Database,
			"-e", "SQLSERVER_SCHEMA="+inst.Schema,
			"-p", fmt.Sprintf("127.0.0.1:%d:1433", inst.Port),
			"-v", vol+":/var/opt/mssql",
			"-v", filepath.Join(engineDir, "init")+":/init:ro",
			"-v", filepath.Join(engineDir, "docker-entrypoint.sh")+":/entrypoint.sh:ro",
			"--entrypoint", "/bin/bash",
			image,
			"/entrypoint.sh",
		)
		mb := ""
		if inst.RawEnv != nil {
			mb = strings.TrimSpace(inst.RawEnv["MSSQL_MEMORY_LIMIT_MB"])
		}
		if mb == "" && inst.MemoryLimit != "" {
			mb = parseMemoryMB(inst.MemoryLimit)
		}
		if mb != "" {
			args = insertEnvArg(args, "MSSQL_MEMORY_LIMIT_MB="+mb)
		}
	default: // postgres
		version := strings.TrimSpace(inst.Version)
		if version == "" {
			version = "18"
		}
		vol := strings.TrimSpace(inst.Volume)
		if vol == "" {
			vol = "pgdata"
		}
		initDir := filepath.Join(p.projectRoot, "engines", "postgres", "init")
		args = append(args,
			"-e", "POSTGRES_DB="+inst.Database,
			"-e", "POSTGRES_USER="+inst.User,
			"-e", "POSTGRES_PASSWORD="+inst.Password,
			"-e", "POSTGRES_SCHEMA="+inst.Schema,
		)
		if version != "18" {
			args = append(args, "-e", "PGDATA=/var/lib/postgresql/pgdata")
		}
		args = append(args,
			"-p", fmt.Sprintf("127.0.0.1:%d:5432", inst.Port),
			"-v", vol+":/var/lib/postgresql",
			"-v", initDir+":/docker-entrypoint-initdb.d:ro",
			"docker.io/library/postgres:"+version,
		)
	}
	return args, nil
}

func (p *PodmanProvider) stopPodmanContainer(ctx context.Context, inst *DatabaseInstance) error {
	cmd := hiddenCommandContext(ctx, "podman", "rm", "-f", inst.ContainerName)
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf
	if err := cmd.Run(); err != nil {
		detail := strings.TrimSpace(errBuf.String())
		lower := strings.ToLower(detail + " " + err.Error())
		if strings.Contains(lower, "no such container") || strings.Contains(lower, "not found") {
			return nil
		}
		if detail == "" {
			detail = err.Error()
		}
		return fmt.Errorf("failed to stop container: %s (%w)", detail, err)
	}
	return nil
}

func (p *PodmanProvider) purgePodmanContainer(ctx context.Context, inst *DatabaseInstance) error {
	if err := p.stopPodmanContainer(ctx, inst); err != nil {
		return fmt.Errorf("failed to purge container: %w", err)
	}
	vol := strings.TrimSpace(inst.Volume)
	if vol == "" {
		return nil
	}
	cmd := hiddenCommandContext(ctx, "podman", "volume", "rm", "-f", vol)
	_ = cmd.Run() // volume may already be gone
	return nil
}

func (p *PodmanProvider) removeStaleRootfulContainer(ctx context.Context, name string) {
	if runtime.GOOS != "windows" || strings.TrimSpace(name) == "" {
		return
	}
	if _, err := exec.LookPath("docker"); err != nil {
		return
	}
	host, err := p.podmanMachineDOCKERHost(ctx)
	if err != nil || host == "" {
		return
	}
	cmd := hiddenCommandContext(ctx, "docker", "rm", "-f", name)
	cmd.Env = append(os.Environ(), "DOCKER_HOST="+host)
	cmd.Stdout = io.Discard
	cmd.Stderr = io.Discard
	_ = cmd.Run()
}

func (p *PodmanProvider) execPodmanMachine(ctx context.Context, subcmd string) (stderr string, err error) {
	cmd := hiddenCommandContext(ctx, "podman", "machine", subcmd)
	var errBuf bytes.Buffer
	cmd.Stdout = io.Discard
	cmd.Stderr = &errBuf
	err = cmd.Run()
	return strings.TrimSpace(errBuf.String()), err
}

type podmanSystemConnection struct {
	Name    string `json:"Name"`
	URI     string `json:"URI"`
	Default bool   `json:"Default"`
}

func pickPodmanConnectionToDefault(conns []podmanSystemConnection, working map[string]bool) string {
	for _, c := range conns {
		if !working[c.Name] {
			continue
		}
		if c.Default {
			return ""
		}
		return c.Name
	}
	return ""
}

func (p *PodmanProvider) listPodmanConnections(ctx context.Context) ([]podmanSystemConnection, error) {
	cmd := hiddenCommandContext(ctx, "podman", "system", "connection", "list", "--format", "json")
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("podman system connection list: %v (%s)", err, strings.TrimSpace(stderr.String()))
	}
	var conns []podmanSystemConnection
	if err := json.Unmarshal(stdout.Bytes(), &conns); err != nil {
		return nil, fmt.Errorf("parse podman connections: %w", err)
	}
	return conns, nil
}

func (p *PodmanProvider) podmanInfoOK(ctx context.Context, connection string) bool {
	args := []string{"info"}
	if connection != "" {
		args = []string{"--connection", connection, "info"}
	}
	cmd := hiddenCommandContext(ctx, "podman", args...)
	cmd.Stdout = io.Discard
	cmd.Stderr = io.Discard
	return cmd.Run() == nil
}

func (p *PodmanProvider) setPodmanDefaultConnection(ctx context.Context, name string) error {
	cmd := hiddenCommandContext(ctx, "podman", "system", "connection", "default", name)
	var stderr bytes.Buffer
	cmd.Stdout = io.Discard
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("podman system connection default %s: %v (%s)", name, err, strings.TrimSpace(stderr.String()))
	}
	return nil
}

func (p *PodmanProvider) repairPodmanDefaultConnection(ctx context.Context) bool {
	if p.Health(ctx) == EngineOnline {
		return true
	}
	conns, err := p.listPodmanConnections(ctx)
	if err != nil || len(conns) == 0 {
		return false
	}
	working := make(map[string]bool, len(conns))
	for _, c := range conns {
		working[c.Name] = p.podmanInfoOK(ctx, c.Name)
	}
	name := pickPodmanConnectionToDefault(conns, working)
	if name == "" {
		for _, c := range conns {
			if c.Default && working[c.Name] {
				return true
			}
		}
		return false
	}
	if err := p.setPodmanDefaultConnection(ctx, name); err != nil {
		return false
	}
	return p.Health(ctx) == EngineOnline
}

type podmanMachineInspect struct {
	ConnectionInfo struct {
		PodmanPipe *struct {
			Path string `json:"Path"`
		} `json:"PodmanPipe"`
	} `json:"ConnectionInfo"`
}

func (p *PodmanProvider) podmanMachineDOCKERHost(ctx context.Context) (string, error) {
	cmd := hiddenCommandContext(ctx, "podman", "machine", "inspect")
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf("podman machine inspect: %v (%s)", err, strings.TrimSpace(stderr.String()))
	}
	var machines []podmanMachineInspect
	if err := json.Unmarshal(stdout.Bytes(), &machines); err != nil {
		return "", fmt.Errorf("parse podman machine inspect: %w", err)
	}
	if len(machines) == 0 || machines[0].ConnectionInfo.PodmanPipe == nil {
		return "", fmt.Errorf("podman machine inspect: missing PodmanPipe")
	}
	host := windowsNamedPipeToDOCKERHost(machines[0].ConnectionInfo.PodmanPipe.Path)
	if host == "" {
		return "", fmt.Errorf("podman machine inspect: invalid PodmanPipe path %q", machines[0].ConnectionInfo.PodmanPipe.Path)
	}
	return host, nil
}

func isPodmanMachineAlreadyRunning(stderr string) bool {
	return strings.Contains(strings.ToLower(stderr), "already running")
}

func windowsNamedPipeToDOCKERHost(pipePath string) string {
	p := strings.TrimSpace(pipePath)
	if p == "" {
		return ""
	}
	p = strings.ReplaceAll(p, "/", `\`)
	lower := strings.ToLower(p)
	const prefix = `\\.\pipe\`
	if !strings.HasPrefix(lower, prefix) {
		return ""
	}
	name := p[len(prefix):]
	if name == "" {
		return ""
	}
	return "npipe:////./pipe/" + name
}

func insertEnvArg(args []string, envKV string) []string {
	out := make([]string, 0, len(args)+2)
	inserted := false
	for _, a := range args {
		if !inserted && (strings.HasPrefix(a, "docker.io/") || strings.HasPrefix(a, "mcr.microsoft.com/")) {
			out = append(out, "-e", envKV)
			inserted = true
		}
		out = append(out, a)
	}
	if !inserted {
		out = append(out, "-e", envKV)
	}
	return out
}
