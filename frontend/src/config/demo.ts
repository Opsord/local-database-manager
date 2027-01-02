export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export const REPO_OWNER = 'Opsord';
export const REPO_NAME = 'local-database-manager';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const RELEASES_URL = `${REPO_URL}/releases`;
export const LATEST_RELEASE_URL = `${REPO_URL}/releases/latest`;
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
export const FALLBACK_VERSION = import.meta.env.VITE_APP_VERSION || 'v0.4.0';

export interface AppScreenshot {
  id: string;
  title: string;
  shortcut: string;
  caption: string;
  file: string;
}

export const DESKTOP_SCREENSHOTS: AppScreenshot[] = [
  {
    id: 'desktop-obsidian',
    title: 'Workspace & Inspector',
    shortcut: 'Obsidian Rack',
    caption: 'Live instance health, CPU/RAM metrics, one-click URI/CLI/.env export, and inline configuration copy.',
    file: 'screenshots/05-desktop-obsidian.png',
  },
  {
    id: 'desktop-logs',
    title: 'Live Streaming Logs',
    shortcut: 'l',
    caption: 'Docked real-time container logs with FOLLOWING/PAUSED toggle, live substring filter, and copy-visible-lines.',
    file: 'screenshots/07-desktop-logs.png',
  },
  {
    id: 'desktop-palette',
    title: 'Command Palette',
    shortcut: 'Ctrl+K',
    caption: 'Jump between instances, toggle containers, copy URIs, switch themes, or open engines from the keyboard.',
    file: 'screenshots/08-desktop-palette.png',
  },
  {
    id: 'desktop-paper',
    title: 'Paper Rack Theme',
    shortcut: 'Light',
    caption: 'High-contrast daylight theme designed for bright workspaces — persists seamlessly across sessions.',
    file: 'screenshots/06-desktop-paper.png',
  },
];

export const TUI_SCREENSHOTS: AppScreenshot[] = [
  {
    id: 'instances',
    title: 'Instances Workspace',
    shortcut: '↑↓ / Space',
    caption: 'Live health, CPU%, RAM usage, ports, and instant start/stop across Docker & Podman.',
    file: 'screenshots/04-instances.png',
  },
  {
    id: 'wizard',
    title: 'Interactive Create Wizard',
    shortcut: 'n',
    caption: 'Auto-suggests free ports, derives versioned volumes, and generates .env definitions.',
    file: 'screenshots/01-wizard.png',
  },
  {
    id: 'engines',
    title: 'Container Engines Panel',
    shortcut: 'e',
    caption: 'Inspect Docker and Podman daemons and start or stop them without leaving the terminal.',
    file: 'screenshots/02-engines.png',
  },
  {
    id: 'actions',
    title: 'Docked Actions Menu',
    shortcut: 'Enter',
    caption: 'Copy URI, export backend .env, stream logs, edit config, purge volume, or delete.',
    file: 'screenshots/03-actions.png',
  },
];

export interface CliCommandExample {
  command: string;
  description: string;
}

export const CLI_COMMANDS: CliCommandExample[] = [
  { command: 'dbm list', description: 'List all instances, ports, statuses, CPU% & RAM' },
  { command: 'dbm up orders-pg', description: 'Start an instance container (alias: dbm start)' },
  { command: 'dbm down orders-pg', description: 'Stop a running instance (alias: dbm stop)' },
  { command: 'dbm restart billing-mssql', description: 'Restart an instance cleanly' },
  { command: 'dbm uri orders-pg --copy', description: 'Print or copy the full connection URI' },
  { command: 'dbm env orders-pg --copy', description: 'Export ready-to-paste backend .env block' },
  { command: 'dbm logs orders-pg', description: 'Stream real-time container logs in stdout' },
];
