import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ConfirmState } from '../types';

interface ConfirmBannerProps {
  confirm: ConfirmState;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onDismiss?: () => void;
}

function describeConfirm(confirm: ConfirmState): {
  title: string;
  detail: string;
  danger: boolean;
  cancelLabel: string;
  confirmLabel: string;
} {
  switch (confirm.kind) {
    case 'purge':
      return {
        title: `Purge container and volume for '${confirm.inst.name}'?`,
        detail: 'Runs down -v and permanently deletes persistent volume data. Keeps the .env file.',
        danger: true,
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
      };
    case 'delete':
      return {
        title: `Delete instance '${confirm.inst.name}'?`,
        detail: 'Purges container + volume AND removes the .env file from instances/.',
        danger: true,
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
      };
    case 'engine-start-retry': {
      const name = confirm.runtime === 'podman' ? 'Podman' : 'Docker';
      return {
        title: `${name} is offline. Start ${name} and retry starting '${confirm.inst.name}'?`,
        detail: `Launches ${name} daemon and waits for readiness before starting the instance.`,
        danger: false,
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
      };
    }
    case 'engine-stop': {
      const name = confirm.runtime === 'podman' ? 'Podman' : 'Docker';
      return {
        title: `Stop ${name} engine?`,
        detail: `All running ${name} containers will stop when the daemon shuts down.`,
        danger: true,
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
      };
    }
    case 'quit-stop-engine': {
      const name = confirm.runtime === 'podman' ? 'Podman' : 'Docker';
      return {
        title: `${name} is running. Stop ${name} before quitting?`,
        detail: `Press 'y' to stop ${name} & quit, 'n' to keep running & quit, or [Esc] to cancel.`,
        danger: false,
        cancelLabel: 'Keep & Quit',
        confirmLabel: 'Stop & Quit',
      };
    }
    case 'restart-after-edit':
      return {
        title: `Restart '${confirm.newName}' with the updated configuration?`,
        detail: confirm.volumeChanged
          ? `Volume will change to ${confirm.derivedVolume}. Previous volume is kept until purged.`
          : 'Stops the running container and restarts it using the updated .env settings.',
        danger: false,
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
      };
    case 'update-available':
      return {
        title: `Update ${confirm.info.latest_version} is available (current: ${confirm.info.current_version}). Install now?`,
        detail: 'Downloads the release archive, verifies SHA-256 checksum, and replaces the binary.',
        danger: false,
        cancelLabel: 'Later',
        confirmLabel: 'Install Update',
      };
    case 'update-restart':
      return {
        title: `Updated to ${confirm.version}. Restart application now?`,
        detail: 'Running database containers will remain active while the desktop UI restarts.',
        danger: false,
        cancelLabel: 'Later',
        confirmLabel: 'Restart Now',
      };
  }
}

export const ConfirmBanner: React.FC<ConfirmBannerProps> = ({
  confirm,
  busy,
  onConfirm,
  onCancel,
  onDismiss,
}) => {
  const { title, detail, danger, cancelLabel, confirmLabel } = describeConfirm(confirm);

  return (
    <div
      className={`px-4 py-3 border-t-2 bg-elevated flex flex-wrap items-center justify-between gap-3 shrink-0 ${
        danger ? 'border-status-stopped' : 'border-accent'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span
          className={`p-1.5 rounded-md shrink-0 mt-0.5 ${
            danger
              ? 'bg-status-stopped-soft text-status-stopped'
              : 'bg-accent-soft text-accent'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-ink-primary">
            {title}
          </div>
          <div className="text-[11.5px] text-ink-secondary">
            {detail}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {confirm.kind === 'quit-stop-engine' && onDismiss && (
          <button
            type="button"
            disabled={busy}
            onClick={onDismiss}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium bg-surface border border-border-subtle text-ink-muted hover:text-ink-primary hover:border-border-strong disabled:opacity-50 transition-colors"
          >
            <span>Dismiss</span>
            <span className="kbd">Esc</span>
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium bg-surface border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong disabled:opacity-50 transition-colors"
        >
          <span>{cancelLabel}</span>
          <span className="kbd">n</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold border disabled:opacity-50 transition-colors ${
            danger
              ? 'bg-status-stopped-soft border-status-stopped/50 text-status-stopped hover:bg-status-stopped hover:text-white'
              : 'bg-accent border-accent text-accent-ink hover:bg-accent-hover'
          }`}
        >
          <span>{busy ? 'Working…' : confirmLabel}</span>
          <span className="kbd">y</span>
        </button>
      </div>
    </div>
  );
};
