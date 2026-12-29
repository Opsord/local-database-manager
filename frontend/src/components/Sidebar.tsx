import React from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { ContainerStatus, InstanceDTO } from '../types';

interface SidebarProps {
  instances: InstanceDTO[];
  totalCount: number;
  selectedName: string | null;
  filterText: string;
  isFiltering: boolean;
  filterInputRef: React.RefObject<HTMLInputElement>;
  width: number;
  onSelect: (inst: InstanceDTO) => void;
  onFilterChange: (value: string) => void;
  onFocusFilter: () => void;
  onClearFilter: () => void;
  onNewInstance: () => void;
  onToggleInstance: (inst: InstanceDTO) => void;
}

function statusDotClass(status: ContainerStatus): string {
  switch (status) {
    case 'READY':
      return 'bg-status-ready';
    case 'STARTING':
      return 'bg-status-starting animate-pulse';
    case 'UNKNOWN':
      return 'bg-status-unknown/50';
    default:
      return 'border border-ink-muted/60 bg-transparent';
  }
}

function statusLabel(status: ContainerStatus): string {
  switch (status) {
    case 'READY':
      return 'Running';
    case 'STARTING':
      return 'Starting';
    case 'UNKNOWN':
      return 'Unknown';
    default:
      return 'Stopped';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  instances,
  totalCount,
  selectedName,
  filterText,
  isFiltering,
  filterInputRef,
  width,
  onSelect,
  onFilterChange,
  onFocusFilter,
  onClearFilter,
  onNewInstance,
  onToggleInstance,
}) => {
  return (
    <aside
      className="shrink-0 flex flex-col border-r border-border-subtle bg-surface h-full"
      style={{ width: `${width}px` }}
    >
      {/* Sidebar header */}
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border-subtle">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {isFiltering || filterText
              ? `Filtered (${instances.length}/${totalCount})`
              : 'Instances'}
          </span>
          {!(isFiltering || filterText) && (
            <span className="font-mono text-[10.5px] text-ink-muted/80 tabular-nums">
              {totalCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onNewInstance}
          title="New Database Instance [n]"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface"
        >
          <Plus className="w-3 h-3 stroke-[2.5]" />
          <span>New</span>
        </button>
      </div>

      {/* Live Search box */}
      <div className="px-2.5 py-2 border-b border-border-subtle">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-app border transition-colors ${
            isFiltering ? 'border-accent' : 'border-border-subtle focus-within:border-accent'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
          <input
            ref={filterInputRef}
            type="text"
            value={filterText}
            onFocus={onFocusFilter}
            onChange={(e) => onFilterChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClearFilter();
                (e.target as HTMLInputElement).blur();
              } else if (e.key === 'Enter') {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder="Filter instances… [/]"
            className="w-full bg-transparent outline-none text-[12px] font-mono text-ink-primary placeholder:text-ink-muted/70"
          />
          {filterText && (
            <button
              type="button"
              onClick={onClearFilter}
              className="p-0.5 rounded text-ink-muted hover:text-ink-primary transition-colors"
              title="Clear filter [Esc]"
              aria-label="Clear filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Instances list */}
      <div className="flex-1 overflow-y-auto py-1">
        {instances.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-2.5">
            {filterText ? (
              <>
                <p className="text-[12px] text-ink-muted">No matching instances.</p>
                <button
                  type="button"
                  onClick={onClearFilter}
                  className="text-[11.5px] font-medium text-accent hover:underline"
                >
                  Clear filter [Esc]
                </button>
              </>
            ) : (
              <>
                <p className="text-[12px] text-ink-secondary">No database instances yet.</p>
                <button
                  type="button"
                  onClick={onNewInstance}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Create instance</span>
                </button>
              </>
            )}
          </div>
        ) : (
          instances.map((inst) => {
            const selected = inst.name === selectedName;
            const isRunning = inst.status === 'READY' || inst.status === 'STARTING';
            const engineTag = inst.engine_type === 'sqlserver' ? 'MSSQL' : 'PG';
            const versionPart = inst.version ? ` ${inst.version}` : '';
            const runtimeLabel = inst.runtime === 'podman' ? 'podman' : 'docker';

            return (
              <div
                key={inst.name}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(inst)}
                onDoubleClick={() => onToggleInstance(inst)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSelect(inst);
                }}
                title={`${inst.name} (${statusLabel(inst.status)}) — Double-click to ${
                  isRunning ? 'stop' : 'start'
                }`}
                className={`group relative flex items-center justify-between gap-2 px-3 py-2 cursor-pointer border-l-2 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent ${
                  selected
                    ? 'bg-selected border-l-accent'
                    : 'border-l-transparent hover:bg-hover'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass(inst.status)}`}
                    aria-label={statusLabel(inst.status)}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-[12.5px] truncate leading-tight ${
                        selected
                          ? 'font-semibold text-ink-primary'
                          : 'font-medium text-ink-secondary group-hover:text-ink-primary'
                      }`}
                    >
                      {inst.name}
                    </div>
                    <div className="font-mono text-[10.5px] text-ink-muted mt-0.5 truncate">
                      <span>{engineTag}{versionPart}</span>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span>{runtimeLabel}</span>
                    </div>
                  </div>
                </div>

                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    selected ? 'text-ink-primary font-medium' : 'text-ink-muted'
                  }`}
                >
                  :{inst.port}
                </span>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
