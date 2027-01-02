import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Play,
  Plus,
  ScrollText,
  Square,
  Trash2,
} from 'lucide-react';
import type { ContainerStatus, InstanceDTO } from '../types';

type ConnectTab = 'uri' | 'cli' | 'env';

interface InspectorPaneProps {
  instance: InstanceDTO | null;
  busyAction: string | null;
  onToggleRun: (inst: InstanceDTO) => void;
  onOpenLogs: (inst: InstanceDTO) => void;
  onEdit: (inst: InstanceDTO) => void;
  onOpenEditor: (inst: InstanceDTO) => void;
  onPurge: (inst: InstanceDTO) => void;
  onDelete: (inst: InstanceDTO) => void;
  onCopy: (text: string, label: string) => void;
  onNewInstance: () => void;
}

function statusMeta(status: ContainerStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'READY':
      return {
        label: 'RUNNING',
        dotClass: 'bg-status-ready',
        textClass: 'text-status-ready',
      };
    case 'STARTING':
      return {
        label: 'STARTING',
        dotClass: 'bg-status-starting animate-pulse',
        textClass: 'text-status-starting',
      };
    case 'UNKNOWN':
      return {
        label: 'UNKNOWN',
        dotClass: 'bg-status-unknown/60',
        textClass: 'text-status-unknown',
      };
    default:
      return {
        label: 'STOPPED',
        dotClass: 'border border-ink-muted/70 bg-transparent',
        textClass: 'text-ink-muted',
      };
  }
}

function formatVersionDisplay(inst: InstanceDTO): string {
  if (inst.engine_type === 'sqlserver') {
    if (inst.version === 'azure-edge') return 'Azure SQL Edge';
    if (inst.version === '2022') return '2022';
  }
  return inst.version || '—';
}

export const InspectorPane: React.FC<InspectorPaneProps> = ({
  instance,
  busyAction,
  onToggleRun,
  onOpenLogs,
  onEdit,
  onOpenEditor,
  onPurge,
  onDelete,
  onCopy,
  onNewInstance,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [connectTab, setConnectTab] = useState<ConnectTab>('uri');
  const [showPassword, setShowPassword] = useState(false);

  // Never carry revealed password state over to another instance
  useEffect(() => {
    setShowPassword(false);
  }, [instance?.name]);

  const handleCopyToken = (key: string, value: string, label: string) => {
    if (!value || value === '-' || value === '—') return;
    onCopy(value, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  if (!instance) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-app">
        <div className="p-2.5 rounded-2xl bg-surface border border-border-subtle mb-4">
          <img
            src={`${import.meta.env.BASE_URL}dbm-icon.svg`}
            alt="DBM"
            width={44}
            height={44}
            className="w-11 h-11"
          />
        </div>
        <p className="text-sm font-semibold text-ink-primary mb-1">
          No instance selected
        </p>
        <p className="text-[12px] text-ink-muted max-w-xs mb-5">
          Pick a database from the left panel or create a new PostgreSQL / SQL Server instance.
        </p>
        <button
          type="button"
          onClick={onNewInstance}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-[12px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>New Database Instance</span>
          <span className="font-mono text-[10px] opacity-75 ml-1">[n]</span>
        </button>
      </div>
    );
  }

  const isRunning = instance.status === 'READY' || instance.status === 'STARTING';
  const st = statusMeta(instance.status);
  const engineDisplay =
    instance.engine_type === 'sqlserver' ? 'SQL Server' : 'PostgreSQL';

  const metadataFields: Array<{
    key: string;
    label: string;
    value: string;
    secret?: boolean;
  }> = [
    { key: 'container', label: 'Container', value: instance.container_name || '—' },
    { key: 'database', label: 'Database', value: instance.database || '—' },
    { key: 'user', label: 'User', value: instance.user || '—' },
    { key: 'password', label: 'Password', value: instance.password || '—', secret: true },
    { key: 'schema', label: 'Schema', value: instance.schema || '—' },
    { key: 'volume', label: 'Volume', value: instance.volume || '—' },
    { key: 'project', label: 'Project', value: instance.project_name || '—' },
  ];

  const activeSnippet =
    connectTab === 'uri'
      ? {
          key: 'uri',
          label: 'Connection URI',
          shortcut: 'c',
          copyLabel: 'Copy URI',
          content: instance.connection_uri,
          multiline: false,
        }
      : connectTab === 'cli'
        ? {
            key: 'cli',
            label: 'CLI Command',
            shortcut: undefined,
            copyLabel: 'Copy CLI',
            content: instance.cli_command,
            multiline: false,
          }
        : {
            key: 'envblock',
            label: 'Backend .env block',
            shortcut: 'E',
            copyLabel: 'Copy .env',
            content: instance.backend_env,
            multiline: true,
          };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 bg-app">
      <div className="max-w-5xl space-y-5">
      {/* Instance Header & Action Hierarchy */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border-subtle">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dotClass}`} />
            <h1 className="text-lg font-bold tracking-tight text-ink-primary truncate">
              {instance.name}
            </h1>
            <span className="font-mono text-[10.5px] font-medium px-2 py-0.5 rounded bg-surface border border-border-subtle text-ink-secondary">
              {engineDisplay} {formatVersionDisplay(instance)}
            </span>
            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-surface border border-border-subtle text-ink-muted uppercase">
              {instance.runtime}
            </span>
          </div>
          <p className="font-mono text-[11px] text-ink-muted truncate" title={instance.env_file_path}>
            {instance.env_file_path}
          </p>
        </div>

        {/* Grouped Toolbar: Primary | Secondary | Destructive */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onToggleRun(instance)}
            title="Start or Stop container [Space]"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isRunning
                ? 'bg-status-stopped-soft text-status-stopped border border-status-stopped/40 hover:bg-status-stopped hover:text-white'
                : 'bg-accent text-accent-ink hover:bg-accent-hover'
            }`}
          >
            {isRunning ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{isRunning ? 'Stop' : 'Start'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenLogs(instance)}
            title="View live container logs [l]"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-surface border border-border-subtle text-ink-primary hover:border-border-strong hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ScrollText className="w-3.5 h-3.5 text-ink-muted" />
            <span>Logs</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(instance)}
            title="Edit instance configuration"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-surface border border-border-subtle text-ink-primary hover:border-border-strong hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Edit3 className="w-3.5 h-3.5 text-ink-muted" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenEditor(instance)}
            title="Open .env file in external editor [o]"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-surface border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
            <span>.env</span>
          </button>

          <span className="h-5 w-px bg-border-subtle mx-1 hidden sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onPurge(instance)}
            title="Purge container and volume (down -v) [d]"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-medium text-ink-muted hover:text-status-starting hover:bg-status-starting-soft transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Purge</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onDelete(instance)}
            title="Delete instance (purge + remove .env) [D]"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-medium text-ink-muted hover:text-status-stopped hover:bg-status-stopped-soft transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Unified Horizontal Telemetry Strip */}
      <section
        aria-label="Live instance telemetry"
        className="rounded-lg bg-surface border border-border-subtle grid grid-cols-4 divide-x divide-border-subtle overflow-hidden"
      >
        <button
          type="button"
          onClick={() => handleCopyToken('metric-status', st.label, 'Status')}
          title="Click to copy status"
          className="px-4 py-3 text-left hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center justify-between">
            <span>Status</span>
            {copiedKey === 'metric-status' && (
              <span className="text-status-ready">Copied</span>
            )}
          </div>
          <div className={`mt-1 inline-flex items-center gap-2 font-mono text-[13.5px] font-semibold ${st.textClass}`}>
            <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
            <span>{st.label}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCopyToken('metric-port', String(instance.port), 'Port')}
          title="Click to copy port"
          className="px-4 py-3 text-left hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center justify-between">
            <span>Endpoint</span>
            {copiedKey === 'metric-port' && (
              <span className="text-status-ready">Copied</span>
            )}
          </div>
          <div className="mt-1 font-mono text-[13.5px] font-semibold text-accent tabular-nums">
            localhost:{instance.port}
          </div>
        </button>

        <button
          type="button"
          disabled={!instance.cpu_usage || instance.cpu_usage === '-'}
          onClick={() => handleCopyToken('metric-cpu', instance.cpu_usage, 'CPU Usage')}
          title={instance.cpu_usage && instance.cpu_usage !== '-' ? 'Click to copy CPU usage' : undefined}
          className="px-4 py-3 text-left hover:bg-hover transition-colors disabled:hover:bg-transparent disabled:cursor-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center justify-between">
            <span>CPU</span>
            {copiedKey === 'metric-cpu' && (
              <span className="text-status-ready">Copied</span>
            )}
          </div>
          <div className="mt-1 font-mono text-[13.5px] font-semibold text-ink-primary tabular-nums">
            {instance.cpu_usage && instance.cpu_usage !== '-' ? instance.cpu_usage : '—'}
          </div>
        </button>

        <button
          type="button"
          disabled={!instance.memory_usage || instance.memory_usage === '-'}
          onClick={() => handleCopyToken('metric-mem', instance.memory_usage, 'Memory Usage')}
          title={instance.memory_usage && instance.memory_usage !== '-' ? 'Click to copy memory usage' : undefined}
          className="px-4 py-3 text-left hover:bg-hover transition-colors disabled:hover:bg-transparent disabled:cursor-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center justify-between gap-2">
            <span>Memory</span>
            <span className="text-[10px] font-normal text-ink-muted tabular-nums">
              {copiedKey === 'metric-mem' ? (
                <span className="text-status-ready font-semibold">Copied</span>
              ) : (
                `limit ${instance.memory_limit}`
              )}
            </span>
          </div>
          <div className="mt-1 font-mono text-[13.5px] font-semibold text-ink-primary tabular-nums truncate">
            {instance.memory_usage && instance.memory_usage !== '-' ? instance.memory_usage : '—'}
          </div>
        </button>
      </section>

      {/* Unified Connection & Export Panel (Tabs: URI | CLI | .env) */}
      <section className="rounded-lg bg-surface border border-border-subtle overflow-hidden">
        <div className="px-3 py-2 border-b border-border-subtle bg-panel flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Connection formats" className="inline-flex items-center gap-1">
            {(
              [
                { id: 'uri', label: 'Connection URI', kbd: 'c' },
                { id: 'cli', label: 'CLI Command' },
                { id: 'env', label: 'Backend .env', kbd: 'E' },
              ] as const
            ).map((tab) => {
              const active = connectTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setConnectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    active
                      ? 'bg-selected text-ink-primary font-semibold border border-border-strong'
                      : 'text-ink-muted hover:text-ink-primary hover:bg-hover border border-transparent'
                  }`}
                >
                  <span>{tab.label}</span>
                  {'kbd' in tab && tab.kbd && <span className="kbd">{tab.kbd}</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              handleCopyToken(activeSnippet.key, activeSnippet.content, activeSnippet.label)
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              copiedKey === activeSnippet.key
                ? 'bg-status-ready-soft border-status-ready/50 text-status-ready'
                : 'bg-app border-border-subtle text-ink-primary hover:border-border-strong'
            }`}
          >
            {copiedKey === activeSnippet.key ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-ink-muted" />
            )}
            <span>{copiedKey === activeSnippet.key ? 'Copied' : activeSnippet.copyLabel}</span>
          </button>
        </div>

        <div className="p-3 bg-app/70">
          {activeSnippet.multiline ? (
            <pre
              onClick={() =>
                handleCopyToken(activeSnippet.key, activeSnippet.content, activeSnippet.label)
              }
              title="Click to copy"
              className="font-mono text-[11.5px] leading-relaxed text-ink-secondary overflow-x-auto select-text cursor-pointer m-0"
            >
              {activeSnippet.content}
            </pre>
          ) : (
            <code
              onClick={() =>
                handleCopyToken(activeSnippet.key, activeSnippet.content, activeSnippet.label)
              }
              title="Click to copy"
              className="block font-mono text-[12px] text-ink-primary break-all select-text cursor-pointer"
            >
              {activeSnippet.content}
            </code>
          )}
        </div>
      </section>

      {/* Configuration Spec Grid */}
      <section className="rounded-lg bg-surface border border-border-subtle overflow-hidden">
        <div className="px-3.5 py-2 border-b border-border-subtle bg-panel flex items-center justify-between">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Configuration
          </span>
          <span className="font-mono text-[10.5px] text-ink-muted">
            Click any value to copy
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {metadataFields.map((f, idx) => {
            const isCopied = copiedKey === f.key;
            const isOddTotal = metadataFields.length % 2 === 1;
            const isTrailingFullRow = isOddTotal && idx === metadataFields.length - 1;
            const isRightCol = !isTrailingFullRow && idx % 2 === 1;
            const isLastRow = isTrailingFullRow || (!isOddTotal && idx >= metadataFields.length - 2);

            return (
              <div
                key={f.key}
                className={`flex items-center justify-between gap-3 px-3.5 py-2 text-[12px] ${
                  isTrailingFullRow ? 'md:col-span-2' : ''
                } ${
                  !isLastRow
                    ? 'border-b border-border-subtle'
                    : 'border-b md:border-b-0 border-border-subtle last:border-b-0'
                } ${isRightCol ? 'md:border-l md:border-border-subtle' : ''}`}
              >
                <span className="text-ink-muted font-medium shrink-0 w-24">
                  {f.label}
                </span>

                <div className="flex items-center gap-1.5 min-w-0">
                  {f.secret && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      title={showPassword ? 'Hide password' : 'Reveal password'}
                      aria-label={showPassword ? 'Hide password' : 'Reveal password'}
                      className="p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-hover transition-colors shrink-0"
                    >
                      {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopyToken(f.key, f.value, f.label)}
                    title={`Click to copy ${f.label}`}
                    className={`font-mono text-right truncate px-1.5 py-0.5 rounded transition-colors cursor-pointer tabular-nums ${
                      isCopied
                        ? 'bg-status-ready-soft text-status-ready'
                        : 'text-ink-primary hover:bg-hover'
                    }`}
                  >
                    {f.secret && !showPassword ? '••••••••' : f.value}
                    {isCopied && <span className="ml-1.5 text-[10px]">✓</span>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      </div>
    </div>
  );
};
