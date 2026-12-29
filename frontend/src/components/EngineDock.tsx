import React from 'react';
import { Power, Square, X } from 'lucide-react';
import type { EngineHealth, EnginesHealthDTO } from '../types';

interface EngineDockProps {
  engines: EnginesHealthDTO;
  busy: boolean;
  onStartEngine: (runtime: 'docker' | 'podman') => void;
  onRequestStopEngine: (runtime: 'docker' | 'podman') => void;
  onClose: () => void;
}

function healthDisplay(health: EngineHealth): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (health) {
    case 'ONLINE':
      return {
        label: 'ONLINE',
        dotClass: 'bg-status-ready',
        textClass: 'text-status-ready',
      };
    case 'OFFLINE':
      return {
        label: 'OFFLINE',
        dotClass: 'bg-status-stopped',
        textClass: 'text-status-stopped',
      };
    default:
      return {
        label: 'NOT INSTALLED',
        dotClass: 'bg-status-unknown/60',
        textClass: 'text-ink-muted',
      };
  }
}

export const EngineDock: React.FC<EngineDockProps> = ({
  engines,
  busy,
  onStartEngine,
  onRequestStopEngine,
  onClose,
}) => {
  const rows: Array<{ runtime: 'docker' | 'podman'; name: string; health: EngineHealth }> = [
    { runtime: 'docker', name: 'Docker', health: engines.docker },
    { runtime: 'podman', name: 'Podman', health: engines.podman },
  ];

  return (
    <section className="shrink-0 border-t border-accent/60 bg-surface">
      <div className="px-4 py-2 border-b border-border-subtle bg-panel flex items-center justify-between">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-accent">
          Container Engines
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Close [Esc]"
          className="p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-hover transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
        {rows.map((row) => {
          const st = healthDisplay(row.health);
          return (
            <div
              key={row.runtime}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-app border border-border-subtle"
            >
              <div className="space-y-0.5">
                <div className="text-[13px] font-semibold text-ink-primary">
                  {row.name}
                </div>
                <div className={`inline-flex items-center gap-1.5 text-[11px] font-mono ${st.textClass}`}>
                  <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                  <span>{st.label}</span>
                </div>
              </div>

              {row.health === 'OFFLINE' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onStartEngine(row.runtime)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-semibold bg-status-ready-soft border border-status-ready/40 text-status-ready hover:bg-status-ready hover:text-white disabled:opacity-50 transition-colors"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Start {row.name}</span>
                </button>
              )}

              {row.health === 'ONLINE' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRequestStopEngine(row.runtime)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-semibold bg-status-stopped-soft border border-status-stopped/40 text-status-stopped hover:bg-status-stopped hover:text-white disabled:opacity-50 transition-colors"
                >
                  <Square className="w-3 h-3" />
                  <span>Stop {row.name}</span>
                </button>
              )}

              {row.health === 'NOT_INSTALLED' && (
                <span className="text-[11px] font-mono text-ink-muted">
                  Not found in PATH
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
