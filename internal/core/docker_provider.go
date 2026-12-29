package core

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// DockerProvider implements RuntimeProvider for the Docker runtime engine.
type DockerProvider struct {
	projectRoot    string
	healthOverride func(context.Context) EngineHealth
}

// NewDockerProvider creates a new DockerProvider configured for projectRoot.
func NewDockerProvider(projectRoot string) *DockerProvider {
	return &DockerProvider{projectRoot: projectRoot}
}

// Name returns the provider name.
func (p *DockerProvider) Name() string {
	return "docker"
}

// Health checks if Docker is installed and running.
func (p *DockerProvider) Health(ctx context.Context) EngineHealth {
	if p.healthOverride != nil {
		return p.healthOverride(ctx)
	}
	if _, err := exec.LookPath("docker"); err != nil {
		return EngineNotInstalled
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "docker", "info")
	cmd.Stdout = io.Discard
	cmd.Stderr = io.Discard
	if err := cmd.Run(); err != nil {
		return EngineOffline
	}
	return EngineOnline
}

// StartDaemon starts Docker Desktop if offline.
func (p *DockerProvider) StartDaemon(ctx context.Context) error {
	health := p.Health(ctx)
	if health == EngineOnline {
		return nil
	}
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: docker", ErrEngineNotInstalled)
	}
	slog.Info("Starting Docker daemon")
	return startDockerDaemon(ctx, p.Health)
}

// StopDaemon stops Docker Desktop if online.
func (p *DockerProvider) StopDaemon(ctx context.Context) error {
	health := p.Health(ctx)
	if health == EngineOffline {
		return nil
	}
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: docker", ErrEngineNotInstalled)
	}
	slog.Info("Stopping Docker daemon")
	return stopDockerDaemon(ctx, p.Health)
}

// GetComposeFile resolves the docker-compose.yml path.
func (p *DockerProvider) GetComposeFile(inst *DatabaseInstance) string {
	engineFolder := inst.EngineType
	if engineFolder == "sqlserver" {
		engineFolder = "sql-server"
	}
	return filepath.Join(p.projectRoot, "engines", engineFolder, "docker-compose.yml")
}

// BuildComposeArgs returns the binary and args for a compose command.
func (p *DockerProvider) BuildComposeArgs(inst *DatabaseInstance, extraArgs ...string) (string, []string) {
	composeFile := p.GetComposeFile(inst)
	projectName := inst.ProjectName
	if projectName == "" {
		projectName = inst.Name
	}
	args := []string{
		"compose",
		"-p", projectName,
		"-f", composeFile,
		"--env-file", inst.EnvFilePath,
	}
	args = append(args, extraArgs...)
	return "docker", args
}

// Start launches the container via docker compose up -d.
func (p *DockerProvider) Start(ctx context.Context, inst *DatabaseInstance) error {
	health := p.Health(ctx)
	if health == EngineNotInstalled {
		return fmt.Errorf("%w: docker", ErrEngineNotInstalled)
	}
	if health == EngineOffline {
		return fmt.Errorf("%w: docker daemon is not running", ErrEngineOffline)
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()

	slog.Info("Starting Docker instance", "name", inst.Name, "container", inst.ContainerName)

	bin, args := p.BuildComposeArgs(inst, "up", "-d")
	cmd := hiddenCommandContext(cmdCtx, bin, args...)
	if inst.EngineType == "postgres" && NormalizePostgresVersion(inst.Version) != "18" {
		if inst.RawEnv == nil || strings.TrimSpace(inst.RawEnv["POSTGRES_PGDATA"]) == "" {
			cmd.Env = append(os.Environ(), "POSTGRES_PGDATA=/var/lib/postgresql/pgdata")
		}
	}
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf

	if err := cmd.Run(); err != nil {
		slog.Error("Failed to start Docker instance", "name", inst.Name, "error", err, "stderr", errBuf.String())
		return ParseComposeError(errBuf.String(), err)
	}

	return nil
}

// Stop stops the container via docker compose down.
func (p *DockerProvider) Stop(ctx context.Context, inst *DatabaseInstance) error {
	cmdCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	slog.Info("Stopping Docker instance", "name", inst.Name, "container", inst.ContainerName)

	bin, args := p.BuildComposeArgs(inst, "down")
	cmd := hiddenCommandContext(cmdCtx, bin, args...)
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf

	if err := cmd.Run(); err != nil {
		slog.Error("Failed to stop Docker instance", "name", inst.Name, "error", err, "stderr", errBuf.String())
		return ParseComposeError(errBuf.String(), err)
	}

	return nil
}

// DownVolumes stops the container and removes volumes via docker compose down -v.
func (p *DockerProvider) DownVolumes(ctx context.Context, inst *DatabaseInstance) error {
	cmdCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	slog.Info("Purging Docker instance volumes", "name", inst.Name, "container", inst.ContainerName)

	bin, args := p.BuildComposeArgs(inst, "down", "-v")
	cmd := hiddenCommandContext(cmdCtx, bin, args...)
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf

	if err := cmd.Run(); err != nil {
		slog.Error("Failed to purge Docker instance", "name", inst.Name, "error", err, "stderr", errBuf.String())
		return ParseComposeError(errBuf.String(), err)
	}

	return nil
}

// CheckStatus inspects the container state and checks port connectivity.
func (p *DockerProvider) CheckStatus(ctx context.Context, inst *DatabaseInstance) ContainerStatus {
	cmdCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "docker", "ps", "--filter", fmt.Sprintf("name=^/%s$|^%s$", inst.ContainerName, inst.ContainerName), "--format", "{{.State}}")
	var outBuf bytes.Buffer
	cmd.Stdout = &outBuf

	if err := cmd.Run(); err != nil {
		bin, args := p.BuildComposeArgs(inst, "ps", "--format", "{{.State}}")
		cmd = hiddenCommandContext(cmdCtx, bin, args...)
		cmd.Stdout = &outBuf
		if err := cmd.Run(); err != nil {
			return StatusStopped
		}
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

// GetStats retrieves CPU and memory consumption stats for the container.
func (p *DockerProvider) GetStats(ctx context.Context, inst *DatabaseInstance) ContainerStats {
	if inst.Status == StatusStopped {
		return ContainerStats{CPU: "-", Memory: "-"}
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	cmd := hiddenCommandContext(cmdCtx, "docker", "stats", "--no-stream", "--format", "{{.CPUPerc}}\t{{.MemUsage}}", inst.ContainerName)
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

// GetMemoryUsage gets container memory stats.
func (p *DockerProvider) GetMemoryUsage(ctx context.Context, inst *DatabaseInstance) string {
	return p.GetStats(ctx, inst).Memory
}

// LogsCommand returns the command for streaming container logs.
func (p *DockerProvider) LogsCommand(inst *DatabaseInstance) *exec.Cmd {
	bin, args := p.BuildComposeArgs(inst, "logs", "--tail=100", "-f")
	return hiddenCommand(bin, args...)
}
