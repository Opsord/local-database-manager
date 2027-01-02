import { FALLBACK_VERSION, LATEST_RELEASE_URL } from '../config/demo';
import type {
  AppMetadata,
  ContainerStatus,
  EnginesHealthDTO,
  InstanceDTO,
  LogClosedEvent,
  LogLineEvent,
  SaveInstanceRequest,
  SaveInstanceResponse,
  UpdateInfoDTO,
} from '../types';
import type { BackendOverride, WailsServiceBinding } from './backend';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function deriveVolume(engine: string, name: string, version: string): string {
  const cleanName = slugify(name) || 'instance';
  const cleanVer = slugify(version) || (engine === 'sqlserver' ? '2022' : '18');
  const prefix = engine === 'sqlserver' ? 'mssql' : 'pg';
  return `dbm_${prefix}_${cleanName}_v${cleanVer}_data`;
}

function buildDerivedFields(
  engine: string,
  port: number,
  database: string,
  user: string,
  password: string
): Pick<InstanceDTO, 'connection_uri' | 'backend_env' | 'cli_command'> {
  if (engine === 'sqlserver') {
    const uri = `sqlserver://${user}:${password}@localhost:${port}?database=${database}&encrypt=disable`;
    const backendEnv = [
      `DB_ENGINE=sqlserver`,
      `DB_HOST=localhost`,
      `DB_PORT=${port}`,
      `DB_NAME=${database}`,
      `DB_USER=${user}`,
      `DB_PASSWORD=${password}`,
      `DATABASE_URL="${uri}"`,
    ].join('\n');
    const cliCommand = `sqlcmd -S localhost,${port} -U ${user} -P '${password}' -d ${database} -C`;
    return { connection_uri: uri, backend_env: backendEnv, cli_command: cliCommand };
  }

  const uri = `postgresql://${user}:${password}@localhost:${port}/${database}?sslmode=disable`;
  const backendEnv = [
    `DB_ENGINE=postgres`,
    `DB_HOST=localhost`,
    `DB_PORT=${port}`,
    `DB_NAME=${database}`,
    `DB_USER=${user}`,
    `DB_PASSWORD=${password}`,
    `DATABASE_URL="${uri}"`,
  ].join('\n');
  const cliCommand = `psql "${uri}"`;
  return { connection_uri: uri, backend_env: backendEnv, cli_command: cliCommand };
}

function createInstance(params: {
  name: string;
  engine_type: 'postgres' | 'sqlserver';
  runtime: 'docker' | 'podman';
  port: number;
  database: string;
  password: string;
  version: string;
  memory_limit: string;
  status: ContainerStatus;
  container_name?: string;
}): InstanceDTO {
  const user = params.engine_type === 'sqlserver' ? 'sa' : 'postgres';
  const schema = params.engine_type === 'sqlserver' ? 'dbo' : 'public';
  const containerName =
    params.container_name?.trim() ||
    `${params.engine_type === 'sqlserver' ? 'mssql' : 'pg'}-${slugify(params.name)}`;
  const volume = deriveVolume(params.engine_type, params.name, params.version);
  const derived = buildDerivedFields(
    params.engine_type,
    params.port,
    params.database,
    user,
    params.password
  );

  const isRunning = params.status === 'READY';
  const baseCpu =
    params.engine_type === 'sqlserver' ? '2.4%' : params.runtime === 'podman' ? '0.6%' : '0.9%';
  const baseMem =
    params.engine_type === 'sqlserver'
      ? `612MiB / ${params.memory_limit}`
      : `84MiB / ${params.memory_limit}`;

  return {
    id: `demo-${params.name}`,
    name: params.name,
    engine_type: params.engine_type,
    runtime: params.runtime,
    env_file_path: `/workspace/local-database-manager/instances/${params.name}.env`,
    container_name: containerName,
    project_name: `dbm-${slugify(params.name)}`,
    port: params.port,
    database: params.database,
    user,
    password: params.password,
    schema,
    volume,
    version: params.version,
    status: params.status,
    cpu_usage: isRunning ? baseCpu : '-',
    memory_usage: isRunning ? baseMem : '-',
    memory_limit: params.memory_limit,
    ...derived,
  };
}

function createInitialInstances(): InstanceDTO[] {
  return [
    createInstance({
      name: 'orders-pg',
      engine_type: 'postgres',
      runtime: 'docker',
      port: 5432,
      database: 'orders_dev',
      password: 'postgres',
      version: '18',
      memory_limit: '512M',
      status: 'READY',
    }),
    createInstance({
      name: 'billing-mssql',
      engine_type: 'sqlserver',
      runtime: 'docker',
      port: 1433,
      database: 'billing_db',
      password: 'SuperPassword123!',
      version: '2022',
      memory_limit: '2G',
      status: 'READY',
    }),
    createInstance({
      name: 'analytics-pg',
      engine_type: 'postgres',
      runtime: 'podman',
      port: 5433,
      database: 'analytics_warehouse',
      password: 'postgres',
      version: '16',
      memory_limit: '1G',
      status: 'STOPPED',
    }),
    createInstance({
      name: 'edge-sandbox',
      engine_type: 'sqlserver',
      runtime: 'podman',
      port: 1434,
      database: 'edge_sandbox',
      password: 'EdgePassword123!',
      version: 'azure-edge',
      memory_limit: '1G',
      status: 'STOPPED',
    }),
  ];
}

function formatLogTimestamp(): string {
  const now = new Date();
  return now.toISOString().replace('T', ' ').slice(0, 23);
}

function buildInitialLogs(inst: InstanceDTO): string[] {
  const ts = formatLogTimestamp();
  if (inst.engine_type === 'sqlserver') {
    return [
      `${ts} Server      Microsoft SQL Server ${inst.version} (Linux container)`,
      `${ts} Server      Server is listening on [ '0.0.0.0' <ipv4> ${inst.port} ].`,
      `${ts} spid14s     Starting up database '${inst.database}'.`,
      `${ts} spid14s     Recovery is complete. Database '${inst.database}' is online and accepting connections.`,
      `${ts} Logon       Login succeeded for user '${inst.user}'. Connection made using SQL Server authentication.`,
    ];
  }
  return [
    `${ts} UTC [1] LOG:  starting PostgreSQL ${inst.version} on x86_64-pc-linux-musl`,
    `${ts} UTC [1] LOG:  listening on IPv4 address "0.0.0.0", port ${inst.port}`,
    `${ts} UTC [27] LOG:  database system was shut down cleanly`,
    `${ts} UTC [1] LOG:  database system is ready to accept connections`,
    `${ts} UTC [42] LOG:  connection authorized: user=${inst.user} database=${inst.database}`,
  ];
}

function buildStreamingLogLine(inst: InstanceDTO, tick: number): string {
  const ts = formatLogTimestamp();
  if (inst.engine_type === 'sqlserver') {
    const msgs = [
      `${ts} spid54      CHECKDB for database '${inst.database}' finished without errors.`,
      `${ts} spid61      Query store flushed 12 runtime stats records for '${inst.database}'.`,
      `${ts} Logon       Connection pool keep-alive succeeded for user '${inst.user}'.`,
      `${ts} spid29      Checkpoint completed for database '${inst.database}' (14 ms).`,
    ];
    return msgs[tick % msgs.length];
  }
  const msgs = [
    `${ts} UTC [28] LOG:  checkpoint starting: time`,
    `${ts} UTC [28] LOG:  checkpoint complete: wrote 8 buffers (0.1%); 0 WAL file(s) added, 0 removed`,
    `${ts} UTC [51] LOG:  autovacuum launcher: analyzed table "${inst.database}.public.events"`,
    `${ts} UTC [64] LOG:  statement: SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';`,
  ];
  return msgs[tick % msgs.length];
}

function jitterMetric(inst: InstanceDTO): InstanceDTO {
  if (inst.status !== 'READY') {
    return { ...inst, cpu_usage: '-', memory_usage: '-' };
  }
  const isSql = inst.engine_type === 'sqlserver';
  const cpu = isSql
    ? (1.8 + Math.random() * 1.9).toFixed(1)
    : (0.4 + Math.random() * 1.1).toFixed(1);
  const mem = isSql
    ? Math.round(585 + Math.random() * 65)
    : Math.round(76 + Math.random() * 24);
  return {
    ...inst,
    cpu_usage: `${cpu}%`,
    memory_usage: `${mem}MiB / ${inst.memory_limit}`,
  };
}

export interface DemoController {
  override: BackendOverride;
  reset: () => void;
}

export function createDemoController(options?: { onQuit?: () => void }): DemoController {
  let instances: InstanceDTO[] = createInitialInstances();
  let engines: EnginesHealthDTO = {
    docker: 'ONLINE',
    podman: 'ONLINE',
  };

  let logStreamCounter = 0;
  let activeStreamTimer: number | null = null;
  let activeStreamInfo: { id: number; name: string } | null = null;

  const logLineListeners = new Set<(ev: LogLineEvent) => void>();
  const logClosedListeners = new Set<(ev: LogClosedEvent) => void>();

  const stopActiveStream = (emitClosed = false) => {
    if (activeStreamTimer !== null) {
      window.clearInterval(activeStreamTimer);
      activeStreamTimer = null;
    }
    if (emitClosed && activeStreamInfo) {
      const closedEvent: LogClosedEvent = {
        stream_id: activeStreamInfo.id,
        instance_name: activeStreamInfo.name,
      };
      for (const listener of logClosedListeners) {
        listener(closedEvent);
      }
    }
    activeStreamInfo = null;
  };

  const emitLogLine = (streamId: number, instanceName: string, line: string) => {
    const ev: LogLineEvent = {
      stream_id: streamId,
      instance_name: instanceName,
      line,
    };
    for (const listener of logLineListeners) {
      listener(ev);
    }
  };

  const service: WailsServiceBinding = {
    async GetAppMetadata(): Promise<AppMetadata> {
      return {
        app_version: `${FALLBACK_VERSION} · demo`,
        check_updates: false,
        project_root: '/workspace/local-database-manager',
        instances_dir: '/workspace/local-database-manager/instances',
        postgres_versions: ['14', '15', '16', '17', '18'],
        sqlserver_versions: ['2022', 'azure-edge'],
        default_postgres_version: '18',
        default_sqlserver_version: '2022',
        engine_health_interval_ms: 4500,
      };
    },

    async ListInstances(): Promise<InstanceDTO[]> {
      instances = instances.map(jitterMetric);
      return instances.map((item) => ({ ...item }));
    },

    async GetEnginesHealth(): Promise<EnginesHealthDTO> {
      return { ...engines };
    },

    async StartEngine(runtimeName: string): Promise<void> {
      await delay(500);
      if (runtimeName === 'podman') {
        engines = { ...engines, podman: 'ONLINE' };
      } else {
        engines = { ...engines, docker: 'ONLINE' };
      }
    },

    async StopEngine(runtimeName: string): Promise<void> {
      await delay(400);
      const target = runtimeName === 'podman' ? 'podman' : 'docker';
      engines = { ...engines, [target]: 'OFFLINE' };
      instances = instances.map((inst) =>
        inst.runtime === target
          ? { ...inst, status: 'STOPPED', cpu_usage: '-', memory_usage: '-' }
          : inst
      );
    },

    async StartInstance(name: string): Promise<InstanceDTO> {
      const target = instances.find((i) => i.name === name);
      if (!target) {
        throw new Error(`Instance '${name}' not found.`);
      }
      const rt = target.runtime === 'podman' ? 'podman' : 'docker';
      if (engines[rt] !== 'ONLINE') {
        throw new Error(`ENGINE_OFFLINE: ${rt} daemon is currently offline.`);
      }
      await delay(450);
      const updated = jitterMetric({ ...target, status: 'READY' });
      instances = instances.map((i) => (i.name === name ? updated : i));
      return { ...updated };
    },

    async StopInstance(name: string): Promise<InstanceDTO> {
      const target = instances.find((i) => i.name === name);
      if (!target) {
        throw new Error(`Instance '${name}' not found.`);
      }
      await delay(280);
      const updated: InstanceDTO = {
        ...target,
        status: 'STOPPED',
        cpu_usage: '-',
        memory_usage: '-',
      };
      instances = instances.map((i) => (i.name === name ? updated : i));
      return { ...updated };
    },

    async PurgeInstance(name: string): Promise<InstanceDTO> {
      const target = instances.find((i) => i.name === name);
      if (!target) {
        throw new Error(`Instance '${name}' not found.`);
      }
      await delay(350);
      const updated: InstanceDTO = {
        ...target,
        status: 'STOPPED',
        cpu_usage: '-',
        memory_usage: '-',
      };
      instances = instances.map((i) => (i.name === name ? updated : i));
      return { ...updated };
    },

    async DeleteInstance(name: string): Promise<void> {
      await delay(300);
      instances = instances.filter((i) => i.name !== name);
    },

    async SuggestFreePort(startPort: number): Promise<number> {
      const used = new Set(instances.map((i) => i.port));
      let candidate = startPort;
      while (used.has(candidate) && candidate < 65535) {
        candidate += 1;
      }
      return candidate;
    },

    async PreviewDerivedVolume(engine: string, name: string, version: string): Promise<string> {
      return deriveVolume(engine, name, version);
    },

    async GetEngineDefaults(
      engine: string,
      name: string,
      _version: string
    ): Promise<Record<string, string>> {
      const isSql = engine === 'sqlserver';
      const basePort = isSql ? 1433 : 5432;
      const freePort = await service.SuggestFreePort(basePort);
      const prefix = isSql ? 'mssql' : 'pg';
      return {
        container_name: name.trim() ? `${prefix}-${slugify(name)}` : '',
        port: String(freePort),
        password: isSql ? 'SuperPassword123!' : 'postgres',
        memory_limit: isSql ? '2G' : '512M',
      };
    },

    async SaveInstance(req: SaveInstanceRequest): Promise<SaveInstanceResponse> {
      const trimmedName = req.name.trim();
      if (!trimmedName) {
        throw new Error('Instance name is required.');
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(trimmedName)) {
        throw new Error('Instance name can only contain letters, numbers, hyphens, and underscores.');
      }
      const portNum = Number.parseInt(req.port, 10);
      if (Number.isNaN(portNum) || portNum < 1024 || portNum > 65535) {
        throw new Error('Port must be a number between 1024 and 65535.');
      }

      const duplicate = instances.find(
        (i) => i.name === trimmedName && (!req.is_edit || i.name !== req.original_name)
      );
      if (duplicate) {
        throw new Error(`Instance '${trimmedName}' already exists.`);
      }

      const portConflict = instances.find(
        (i) => i.port === portNum && (!req.is_edit || i.name !== req.original_name)
      );
      if (portConflict) {
        throw new Error(`Port ${portNum} is already assigned to '${portConflict.name}'.`);
      }

      const engineType = req.engine === 'sqlserver' ? 'sqlserver' : 'postgres';
      const runtimeType = req.runtime === 'podman' ? 'podman' : 'docker';
      const existing = req.is_edit
        ? instances.find((i) => i.name === req.original_name) ?? null
        : null;

      const nextInst = createInstance({
        name: trimmedName,
        engine_type: engineType,
        runtime: runtimeType,
        port: portNum,
        database: req.database.trim() || slugify(trimmedName),
        password: req.password || (engineType === 'sqlserver' ? 'SuperPassword123!' : 'postgres'),
        version: req.version || (engineType === 'sqlserver' ? '2022' : '18'),
        memory_limit: req.memory_limit.trim() || (engineType === 'sqlserver' ? '2G' : '512M'),
        status: existing?.status ?? 'STOPPED',
        container_name: req.container_name.trim() || undefined,
      });

      const sourceVolume = existing?.volume ?? '';
      const volumeChanged = Boolean(existing && existing.volume !== nextInst.volume);
      const wasRunning = existing?.status === 'READY' || existing?.status === 'STARTING';
      const renamed = Boolean(existing && existing.name !== trimmedName);

      if (existing) {
        instances = instances.map((i) => (i.name === existing.name ? nextInst : i));
      } else {
        instances = [...instances, nextInst];
      }

      return {
        name: nextInst.name,
        env_path: nextInst.env_file_path,
        derived_volume: nextInst.volume,
        source_volume: sourceVolume,
        volume_changed: volumeChanged,
        needs_restart_prompt: wasRunning,
        cleanup_old_env_path: renamed ? existing!.env_file_path : '',
      };
    },

    async RestartAfterEdit(_oldName: string, newName: string): Promise<void> {
      const target = instances.find((i) => i.name === newName);
      if (!target) return;
      await delay(420);
      const rt = target.runtime === 'podman' ? 'podman' : 'docker';
      if (engines[rt] !== 'ONLINE') {
        throw new Error(`${rt} is offline.`);
      }
      const restarted = jitterMetric({ ...target, status: 'READY' });
      instances = instances.map((i) => (i.name === newName ? restarted : i));
    },

    async DiscardRenameCleanup(): Promise<void> {
      await delay(100);
    },

    async StartLogStream(name: string): Promise<void> {
      stopActiveStream(false);
      const inst = instances.find((i) => i.name === name);
      if (!inst) {
        throw new Error(`Instance '${name}' not found.`);
      }
      logStreamCounter += 1;
      const streamId = logStreamCounter;
      activeStreamInfo = { id: streamId, name };

      const seedLines = buildInitialLogs(inst);
      if (inst.status !== 'READY') {
        seedLines.push(
          `${formatLogTimestamp()} [dbm] Container '${inst.container_name}' is currently STOPPED. Press Space to start live activity.`
        );
      }

      window.setTimeout(() => {
        if (activeStreamInfo?.id !== streamId) return;
        for (const line of seedLines) {
          emitLogLine(streamId, name, line);
        }
      }, 80);

      let tick = 0;
      activeStreamTimer = window.setInterval(() => {
        if (activeStreamInfo?.id !== streamId) return;
        const current = instances.find((i) => i.name === name);
        if (!current || current.status !== 'READY') return;
        emitLogLine(streamId, name, buildStreamingLogLine(current, tick));
        tick += 1;
      }, 1900);
    },

    async StopLogStream(): Promise<void> {
      stopActiveStream(false);
    },

    async CopyText(text: string): Promise<void> {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    },

    async OpenEnvInEditor(name: string): Promise<void> {
      throw new Error(
        `Browser demo cannot launch local editors for '${name}.env'. Use Export .env [E] to copy it instead.`
      );
    },

    async CheckForUpdates(): Promise<UpdateInfoDTO> {
      return {
        current_version: `${FALLBACK_VERSION}-demo`,
        latest_version: FALLBACK_VERSION,
        update_available: false,
        is_prerelease: false,
        release_url: LATEST_RELEASE_URL,
        asset_name: '',
        asset_url: LATEST_RELEASE_URL,
        checksum_url: '',
        release_notes: '',
        published_at: '',
      };
    },

    async ApplyUpdate(): Promise<void> {
      throw new Error('Self-update is available in the native Desktop app.');
    },

    async RestartApp(): Promise<void> {
      window.location.reload();
    },
  };

  const override: BackendOverride = {
    service,
    subscribeLogEvents(onLine, onClosed) {
      logLineListeners.add(onLine);
      logClosedListeners.add(onClosed);
      return () => {
        logLineListeners.delete(onLine);
        logClosedListeners.delete(onClosed);
      };
    },
    quitApp() {
      options?.onQuit?.();
    },
  };

  const reset = () => {
    stopActiveStream(false);
    instances = createInitialInstances();
    engines = { docker: 'ONLINE', podman: 'ONLINE' };
  };

  return { override, reset };
}
