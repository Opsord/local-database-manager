import React from 'react';
import {
  ArrowUpCircle,
  Command,
  HelpCircle,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type { EngineHealth, EnginesHealthDTO, InstanceDTO, ThemeId, UpdateInfoDTO } from '../types';

interface TitleBarProps {
  selectedInstance: InstanceDTO | null;
  engines: EnginesHealthDTO;
  engineBusy: boolean;
  isRefreshing: boolean;
  theme: ThemeId;
  appVersion: string;
  updateInfo: UpdateInfoDTO | null;
  onUpdateClick: () => void;
  onToggleTheme: () => void;
  onOpenEngineDock: () => void;
  onRefresh: () => void;
  onOpenPalette: () => void;
  onOpenHelp: () => void;
}

function engineDotClass(health: EngineHealth): string {
  switch (health) {
    case 'ONLINE':
      return 'bg-status-ready';
    case 'OFFLINE':
      return 'bg-status-stopped';
    default:
      return 'bg-status-unknown/50';
  }
}

function engineTextClass(health: EngineHealth): string {
  return health === 'ONLINE' ? 'text-ink-primary' : 'text-ink-muted';
}

function engineTooltipLabel(health: EngineHealth): string {
  switch (health) {
    case 'ONLINE':
      return 'Online';
    case 'OFFLINE':
      return 'Offline';
    default:
      return 'Not installed';
  }
}

export const TitleBar: React.FC<TitleBarProps> = ({
  selectedInstance,
  engines,
  engineBusy,
  isRefreshing,
  theme,
  appVersion,
  updateInfo,
  onUpdateClick,
  onToggleTheme,
  onOpenEngineDock,
  onRefresh,
  onOpenPalette,
  onOpenHelp,
}) => {
  const isLight = theme === 'paper-rack';

  return (
    <header className="h-10 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle bg-panel select-none">
      {/* Left: Brand mark + workspace breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/dbm-icon.svg"
            alt="DBM"
            width={20}
            height={20}
            className="w-5 h-5 shrink-0"
          />
          <span className="text-[13px] font-bold tracking-tight text-ink-primary">
            DBM
          </span>
          <span className="font-mono text-[10px] text-ink-muted tabular-nums">
            {appVersion}
          </span>
        </div>

        <span className="text-border-strong font-mono text-xs" aria-hidden="true">
          /
        </span>
        <span className="font-mono text-[11.5px] text-ink-muted shrink-0">
          instances
        </span>

        {selectedInstance && (
          <>
            <span className="text-border-strong font-mono text-xs" aria-hidden="true">
              /
            </span>
            <span
              className="font-mono text-[11.5px] font-medium text-ink-primary truncate max-w-[220px]"
              title={selectedInstance.env_file_path}
            >
              {selectedInstance.name}.env
            </span>
          </>
        )}
      </div>

      {/* Right: Engines pill + quiet ghost utility controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {updateInfo?.update_available && (
          <button
            type="button"
            onClick={onUpdateClick}
            title={`Update ${updateInfo.latest_version} available [u]`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-accent-soft text-accent border border-accent/40 hover:bg-accent hover:text-accent-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            <span>Update {updateInfo.latest_version}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenEngineDock}
          title={`Container Engines [e] — Docker: ${engineTooltipLabel(engines.docker)}, Podman: ${engineTooltipLabel(engines.podman)}`}
          className="inline-flex items-center gap-2.5 px-2.5 py-1 rounded-md text-[11px] font-mono bg-app border border-border-subtle hover:border-border-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${engineDotClass(engines.docker)}`} />
            <span className={engineTextClass(engines.docker)}>Docker</span>
          </span>
          <span className="h-3 w-px bg-border-subtle" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${engineDotClass(engines.podman)}`} />
            <span className={engineTextClass(engines.podman)}>Podman</span>
          </span>
          {engineBusy && (
            <span className="text-[10px] text-accent">…</span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          title="Command Palette (Ctrl+K)"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-ink-secondary hover:text-ink-primary bg-app border border-border-subtle hover:border-border-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Command className="w-3 h-3 text-ink-muted" />
          <span className="hidden sm:inline font-medium">Search</span>
          <span className="kbd">Ctrl+K</span>
        </button>

        <span className="h-4 w-px bg-border-subtle mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={onRefresh}
          title="Reload instances & engine health [r]"
          aria-label="Reload instances and engine health"
          className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-accent' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={`Switch to ${isLight ? 'Obsidian Rack (Dark)' : 'Paper Rack (Light)'}`}
          aria-label={`Switch to ${isLight ? 'dark' : 'light'} theme`}
          className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenHelp}
          title="Keyboard Shortcuts & Help [?]"
          aria-label="Keyboard shortcuts and help"
          className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
