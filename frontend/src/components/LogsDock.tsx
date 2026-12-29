import React, { useEffect, useMemo, useRef } from 'react';
import { Copy, Pause, Play, Search, Trash2, X } from 'lucide-react';

interface LogsDockProps {
  instanceName: string;
  lines: string[];
  following: boolean;
  filterText: string;
  filterInputRef: React.RefObject<HTMLInputElement>;
  onToggleFollow: () => void;
  onFilterChange: (value: string) => void;
  onCopyLines: (visibleLines: string[]) => void;
  onClearLines: () => void;
  onClose: () => void;
}

export const LogsDock: React.FC<LogsDockProps> = ({
  instanceName,
  lines,
  following,
  filterText,
  filterInputRef,
  onToggleFollow,
  onFilterChange,
  onCopyLines,
  onClearLines,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const visibleLines = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter((line) => line.toLowerCase().includes(q));
  }, [lines, filterText]);

  useEffect(() => {
    if (!following || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [visibleLines, following]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 24 && following) {
      onToggleFollow();
    }
  };

  return (
    <section className="h-[290px] shrink-0 flex flex-col border-t border-accent/60 bg-surface">
      {/* Dock Header */}
      <div className="px-3.5 py-2 border-b border-border-subtle bg-panel flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-accent shrink-0">
              Logs
            </span>
            <span className="text-ink-muted">/</span>
            <span className="text-[12px] font-semibold font-mono text-ink-primary truncate">
              {instanceName}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleFollow}
            title="Toggle follow [f / Space]"
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10.5px] font-mono font-semibold border transition-colors ${
              following
                ? 'bg-status-ready-soft border-status-ready/40 text-status-ready'
                : 'bg-status-starting-soft border-status-starting/40 text-status-starting'
            }`}
          >
            {following ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
            <span>{following ? 'FOLLOWING' : 'PAUSED'}</span>
          </button>

          <span className="text-[11px] font-mono text-ink-muted tabular-nums">
            {filterText.trim() ? `${visibleLines.length}/${lines.length} lines` : `${lines.length} lines`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-app border border-border-subtle focus-within:border-accent transition-colors">
            <Search className="w-3 h-3 text-ink-muted shrink-0" />
            <input
              ref={filterInputRef}
              type="text"
              value={filterText}
              onChange={(e) => onFilterChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  if (filterText) {
                    onFilterChange('');
                  } else {
                    (e.target as HTMLInputElement).blur();
                  }
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder="Filter logs… [/]"
              className="w-40 bg-transparent outline-none text-[11.5px] font-mono text-ink-primary placeholder:text-ink-muted/70"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => onFilterChange('')}
                className="text-ink-muted hover:text-ink-primary transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onCopyLines(visibleLines)}
            title="Copy visible log lines [c]"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-app border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong transition-colors"
          >
            <Copy className="w-3 h-3" />
            <span>Copy</span>
          </button>

          <button
            type="button"
            onClick={onClearLines}
            title="Clear log buffer"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-app border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close logs [Esc]"
            className="p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-hover transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log lines body */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 py-2 bg-app text-ink-secondary font-mono text-[11.5px] leading-relaxed select-text"
      >
        {visibleLines.length === 0 ? (
          <div className="italic text-ink-muted">
            {filterText.trim() ? '(No matching log lines)' : 'Waiting for log output...'}
          </div>
        ) : (
          visibleLines.map((line, idx) => (
            <div key={idx} className="whitespace-pre-wrap break-all hover:bg-hover px-1.5 rounded">
              {line}
            </div>
          ))
        )}
      </div>
    </section>
  );
};
