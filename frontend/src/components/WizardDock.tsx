import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Lock,
  Save,
  Wand2,
  X,
} from 'lucide-react';
import type { AppMetadata, InstanceDTO, SaveInstanceRequest } from '../types';
import { backend, extractErrorMessage } from '../lib/backend';

interface WizardDockProps {
  mode: 'create' | 'edit';
  metadata: AppMetadata;
  initialInstance: InstanceDTO | null;
  onSave: (req: SaveInstanceRequest) => Promise<void>;
  onOpenEditor?: (name: string) => void;
  onCancel: () => void;
}

function versionDisplayLabel(engine: string, version: string): string {
  if (engine === 'sqlserver') {
    if (version === '2022') return '2022 (Full Developer)';
    if (version === 'azure-edge') return 'Azure SQL Edge (ARM64)';
  }
  return version;
}

export const WizardDock: React.FC<WizardDockProps> = ({
  mode,
  metadata,
  initialInstance,
  onSave,
  onOpenEditor,
  onCancel,
}) => {
  const isEdit = mode === 'edit' && initialInstance !== null;

  const [engine, setEngine] = useState<string>(
    isEdit ? initialInstance.engine_type : 'postgres'
  );
  const [runtime, setRuntime] = useState<string>(
    isEdit ? initialInstance.runtime : 'docker'
  );
  const [version, setVersion] = useState<string>(
    isEdit
      ? initialInstance.version ||
          (initialInstance.engine_type === 'sqlserver'
            ? metadata.default_sqlserver_version
            : metadata.default_postgres_version)
      : metadata.default_postgres_version
  );

  const [name, setName] = useState<string>(isEdit ? initialInstance.name : '');
  const [containerName, setContainerName] = useState<string>(
    isEdit ? initialInstance.container_name : ''
  );
  const [port, setPort] = useState<string>(
    isEdit ? String(initialInstance.port) : '5432'
  );
  const [database, setDatabase] = useState<string>(
    isEdit ? initialInstance.database : ''
  );
  const [password, setPassword] = useState<string>(
    isEdit ? initialInstance.password : 'postgres'
  );
  const [memoryLimit, setMemoryLimit] = useState<string>(
    isEdit ? initialInstance.memory_limit : '512M'
  );

  const [containerTouched, setContainerTouched] = useState<boolean>(isEdit);
  const [dbTouched, setDbTouched] = useState<boolean>(isEdit);
  const [portTouched, setPortTouched] = useState<boolean>(isEdit);
  const [passTouched, setPassTouched] = useState<boolean>(isEdit);
  const [memTouched, setMemTouched] = useState<boolean>(isEdit);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [derivedVolume, setDerivedVolume] = useState<string>(
    isEdit ? initialInstance.volume : ''
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorCopied, setErrorCopied] = useState<boolean>(false);

  const handleCopyFormError = async () => {
    if (!formError) return;
    try {
      await backend.copyText(formError);
      setErrorCopied(true);
      window.setTimeout(() => setErrorCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const availableVersions =
    engine === 'sqlserver' ? metadata.sqlserver_versions : metadata.postgres_versions;

  // Initialize free port on create mode
  useEffect(() => {
    if (isEdit) return;
    let active = true;
    backend
      .suggestFreePort(engine === 'sqlserver' ? 1433 : 5432)
      .then((free) => {
        if (active) setPort(String(free));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isEdit]);

  // Live preview derived volume name via Go backend
  useEffect(() => {
    let active = true;
    if (!name.trim()) {
      setDerivedVolume('');
      return;
    }
    backend
      .previewDerivedVolume(engine, name, version)
      .then((vol) => {
        if (active) setDerivedVolume(vol);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [engine, name, version]);

  const handleEngineSwitch = async (nextEngine: string) => {
    if (nextEngine === engine) return;
    const nextDefaultVer =
      nextEngine === 'sqlserver'
        ? metadata.default_sqlserver_version
        : metadata.default_postgres_version;
    setEngine(nextEngine);
    setVersion(nextDefaultVer);

    if (!isEdit) {
      try {
        const defs = await backend.getEngineDefaults(nextEngine, name, nextDefaultVer);
        if (!containerTouched && defs.container_name) setContainerName(defs.container_name);
        if (!portTouched && defs.port) setPort(defs.port);
        if (!passTouched && defs.password) setPassword(defs.password);
        if (!memTouched && defs.memory_limit) setMemoryLimit(defs.memory_limit);
      } catch {
        if (!portTouched) setPort(nextEngine === 'sqlserver' ? '1433' : '5432');
        if (!passTouched) setPassword(nextEngine === 'sqlserver' ? 'SuperPassword123!' : 'postgres');
        if (!memTouched) setMemoryLimit(nextEngine === 'sqlserver' ? '2G' : '512M');
      }
    }
  };

  const handleVersionChange = (nextVer: string) => {
    setVersion(nextVer);
    if (engine === 'sqlserver') {
      if (nextVer === 'azure-edge' && (memoryLimit === '2G' || !memoryLimit)) {
        setMemoryLimit('1G');
      } else if (nextVer !== 'azure-edge' && (memoryLimit === '1G' || !memoryLimit)) {
        setMemoryLimit('2G');
      }
    }
  };

  const handleNameChange = (raw: string) => {
    setName(raw);
    if (!isEdit) {
      const sanitized = raw
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
      const prefix = engine === 'sqlserver' ? 'sql' : 'pg';
      if (!containerTouched) {
        setContainerName(sanitized ? `${prefix}_${sanitized}` : '');
      }
      if (!dbTouched) {
        setDatabase(sanitized ? `${sanitized}_db` : '');
      }
    }
  };

  const handleSuggestPort = async () => {
    try {
      const free = await backend.suggestFreePort(engine === 'sqlserver' ? 1433 : 5432);
      setPort(String(free));
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setErrorCopied(false);
    if (!name.trim()) {
      setFormError('Instance name is required.');
      return;
    }
    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setFormError('Port must be a valid integer between 1 and 65535.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        is_edit: isEdit,
        original_name: isEdit ? initialInstance.name : '',
        engine,
        runtime,
        version,
        name: name.trim(),
        container_name: containerName.trim(),
        port: String(parsedPort),
        database: database.trim(),
        password: password.trim(),
        memory_limit: memoryLimit.trim() || (engine === 'sqlserver' ? '2G' : '512M'),
      });
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const memoryHint =
    engine === 'sqlserver' && version !== 'azure-edge'
      ? 'Recommended: 2G min'
      : 'Recommended: 512M–1G';

  const inputBase =
    'w-full py-1.5 px-2.5 rounded-md text-[12px] font-mono bg-app border border-border-subtle text-ink-primary placeholder:text-ink-muted/70 outline-none focus:border-accent transition-colors';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? `Edit instance ${initialInstance.name}` : 'New database instance'}
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-lg border border-border-strong bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-border-subtle bg-panel flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-accent shrink-0">
            {isEdit ? 'Edit Instance' : 'New Instance'}
          </span>
          {isEdit && (
            <span className="text-[12.5px] font-semibold text-ink-primary truncate">
              {initialInstance.name}
            </span>
          )}
          {derivedVolume && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-app border border-border-subtle text-ink-secondary truncate">
              <span className="text-ink-muted">vol</span>
              <span>{derivedVolume}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isEdit && onOpenEditor && (
            <button
              type="button"
              onClick={() => onOpenEditor(initialInstance.name)}
              title="Open .env in external editor [o]"
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium bg-app border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>External Editor</span>
              <span className="kbd">o</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            title="Cancel [Esc]"
            className="p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-hover transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Form body */}
      <form onSubmit={handleSubmit} className="overflow-y-auto px-4 py-3.5 space-y-4">
        {formError && (
          <div className="px-3 py-2 rounded-md border border-status-stopped/50 bg-status-stopped-soft text-status-stopped text-[12px] flex items-start justify-between gap-2 select-text">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="break-words min-w-0">{formError}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyFormError}
              title="Copy error to clipboard"
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border shrink-0 transition-colors ${
                errorCopied
                  ? 'bg-status-ready-soft border-status-ready/50 text-status-ready'
                  : 'bg-surface border-status-stopped/40 text-status-stopped hover:bg-hover'
              }`}
            >
              {errorCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{errorCopied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        )}

        {/* Section 1: Engine & Runtime */}
        <div className="space-y-2.5">
          <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-ink-muted">
            Engine &amp; Runtime
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Engine
              </label>
              <div className="flex gap-1.5">
                {(['postgres', 'sqlserver'] as const).map((eng) => {
                  const active = engine === eng;
                  return (
                    <button
                      key={eng}
                      type="button"
                      onClick={() => handleEngineSwitch(eng)}
                      className={`flex-1 py-1.5 px-2 rounded-md text-[12px] font-medium border transition-colors ${
                        active
                          ? 'bg-selected border-accent text-ink-primary'
                          : 'bg-app border-border-subtle text-ink-muted hover:text-ink-primary hover:border-border-strong'
                      }`}
                    >
                      {eng === 'postgres' ? 'Postgres' : 'SQL Server'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-[11px] font-medium text-ink-secondary mb-1">
                <span>Runtime</span>
                {isEdit && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-status-starting">
                    <Lock className="w-2.5 h-2.5" /> locked
                  </span>
                )}
              </label>
              <div className="flex gap-1.5">
                {(['docker', 'podman'] as const).map((rt) => {
                  const active = runtime === rt;
                  return (
                    <button
                      key={rt}
                      type="button"
                      disabled={isEdit}
                      onClick={() => setRuntime(rt)}
                      className={`flex-1 py-1.5 px-2 rounded-md text-[12px] font-medium border transition-colors disabled:opacity-55 ${
                        active
                          ? 'bg-selected border-accent text-ink-primary'
                          : 'bg-app border-border-subtle text-ink-muted hover:text-ink-primary hover:border-border-strong'
                      }`}
                    >
                      {rt === 'docker' ? 'Docker' : 'Podman'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Version
              </label>
              <select
                value={version}
                onChange={(e) => handleVersionChange(e.target.value)}
                className={inputBase}
              >
                {availableVersions.map((ver) => (
                  <option key={ver} value={ver}>
                    {versionDisplayLabel(engine, ver)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {engine === 'sqlserver' && (
            <div
              className={`px-2.5 py-1.5 rounded-md border text-[11.5px] flex items-center gap-2 ${
                version === 'azure-edge'
                  ? 'bg-status-starting-soft border-status-starting/40 text-status-starting'
                  : 'bg-app border-border-subtle text-ink-secondary'
              }`}
            >
              {version === 'azure-edge' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
              )}
              <span>
                {version === 'azure-edge'
                  ? 'Retired/frozen on ARM64 by Microsoft. No SQL Agent (512M–1G RAM).'
                  : 'Full SQL Server 2022. Recommended 2G min RAM (Rosetta 2 on Apple Silicon).'}
              </span>
            </div>
          )}
        </div>

        {/* Section 2: Connection & Limits */}
        <div className="space-y-2.5 pt-2 border-t border-border-subtle">
          <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-ink-muted">
            Connection &amp; Limits
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Instance Name <span className="text-accent">*</span>
              </label>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="my_new_instance"
                className={inputBase}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Container Name
              </label>
              <input
                type="text"
                value={containerName}
                onChange={(e) => {
                  setContainerTouched(true);
                  setContainerName(e.target.value);
                }}
                placeholder={engine === 'sqlserver' ? 'sql_my_instance' : 'pg_my_instance'}
                className={inputBase}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Port <span className="text-accent">*</span>
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={port}
                  onChange={(e) => {
                    setPortTouched(true);
                    setPort(e.target.value);
                  }}
                  placeholder="5432"
                  className={`${inputBase} tabular-nums`}
                />
                <button
                  type="button"
                  onClick={handleSuggestPort}
                  title="Suggest next available TCP port"
                  className="px-2 rounded-md border border-border-subtle bg-elevated text-accent hover:border-border-strong hover:bg-hover shrink-0 transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Database
              </label>
              <input
                type="text"
                value={database}
                onChange={(e) => {
                  setDbTouched(true);
                  setDatabase(e.target.value);
                }}
                placeholder="my_new_db"
                className={inputBase}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassTouched(true);
                    setPassword(e.target.value);
                  }}
                  className={`${inputBase} pr-8`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 text-ink-muted hover:text-ink-primary transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-[11px] font-medium text-ink-secondary mb-1">
                <span>Memory Limit</span>
                <span className="font-mono text-[10px] text-ink-muted">{memoryHint}</span>
              </label>
              <input
                type="text"
                value={memoryLimit}
                onChange={(e) => {
                  setMemTouched(true);
                  setMemoryLimit(e.target.value);
                }}
                placeholder="512M"
                className={inputBase}
              />
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium bg-elevated border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong transition-colors"
          >
            <span>Cancel</span>
            <span className="kbd">Esc</span>
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[12px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-50 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Instance'}</span>
          </button>
        </div>
      </form>
      </section>
    </div>
  );
};
