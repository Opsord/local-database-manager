import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ['Ctrl+K / Enter', 'Open Command Palette (actions, instances, themes)'],
  ['↑ / ↓ or k / j', 'Navigate through database instances'],
  ['/', 'Live Search / Filter instances (or filter inside Logs)'],
  ['Space', 'Start or Stop selected container instance'],
  ['c', 'Copy connection URI to clipboard (or visible logs in Logs dock)'],
  ['E / x', 'Copy backend .env configuration block to clipboard'],
  ['l', 'Open live log streamer dock for selected container'],
  ['n', 'Create new database instance with wizard'],
  ['e', 'Toggle Container Engines dock (Start / Stop Docker & Podman)'],
  ['o', 'Open selected instance .env file in external editor'],
  ['d', 'Purge container and persistent volume (down -v); keeps .env'],
  ['D', 'Delete instance: purge container+volume and remove .env'],
  ['r', 'Reload instances & recheck Docker / Podman daemon health'],
  ['u', 'Check for updates or install available update'],
  ['f / Space (Logs)', 'Toggle Following / Paused auto-scroll in Logs dock'],
  ['y / n', 'Confirm or cancel active confirmation prompt'],
  ['?', 'Toggle this keyboard shortcuts reference'],
  ['q', 'Quit application (prompts to stop running engine if online)'],
  ['Esc', 'Close active dock, modal, or clear filter'],
];

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-border-strong bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-border-subtle bg-panel flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" />
            <span className="text-[12.5px] font-semibold text-ink-primary">
              Keyboard Shortcuts &amp; Guide
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-hover transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 max-h-[75vh] overflow-y-auto space-y-4">
          <div className="divide-y divide-border-subtle border-y border-border-subtle">
            {SHORTCUTS.map(([keys, desc]) => (
              <div
                key={keys}
                className="flex items-center gap-3 py-1.5 text-[12px]"
              >
                <span className="w-40 shrink-0 font-mono font-semibold text-accent">
                  {keys}
                </span>
                <span className="text-ink-primary">{desc}</span>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-lg bg-app border border-border-subtle space-y-1 text-[12px]">
            <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-ink-muted">
              Database Drivers &amp; Tools
            </div>
            <div className="text-ink-secondary">
              • <span className="font-medium text-ink-primary">Postgres:</span> psql, pgAdmin, DBeaver, Prisma, TypeORM, GORM
            </div>
            <div className="text-ink-secondary">
              • <span className="font-medium text-ink-primary">SQL Server:</span> sqlcmd, SSMS, Azure Data Studio, EF Core
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium bg-elevated border border-border-subtle text-ink-primary hover:border-border-strong hover:bg-hover transition-colors"
            >
              <span>Close</span>
              <span className="kbd">Esc</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
