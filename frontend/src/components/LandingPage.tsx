import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  Command,
  Copy,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Layers,
  Monitor,
  Moon,
  Play,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react';
import {
  CLI_COMMANDS,
  DESKTOP_SCREENSHOTS,
  FALLBACK_VERSION,
  ISSUES_URL,
  LATEST_RELEASE_API_URL,
  LATEST_RELEASE_URL,
  LICENSE_URL,
  RELEASES_URL,
  REPO_URL,
  TUI_SCREENSHOTS,
} from '../config/demo';
import type { ThemeId } from '../types';

interface LandingPageProps {
  theme: ThemeId;
  onToggleTheme: () => void;
  onOpenDemo: () => void;
}

type DetectedOS = 'windows' | 'linux' | 'macos' | 'unknown';
type ShowcaseTab = 'desktop' | 'tui' | 'cli';

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface LatestReleaseInfo {
  tagName: string;
  htmlUrl: string;
  assets: ReleaseAsset[];
}

function detectClientOS(): DetectedOS {
  if (typeof navigator === 'undefined') return 'unknown';
  const source = `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`.toLowerCase();
  if (source.includes('win')) return 'windows';
  if (source.includes('mac') || source.includes('darwin')) return 'macos';
  if (source.includes('linux')) return 'linux';
  return 'unknown';
}

function resolveAssetUrl(assets: ReleaseAsset[], filename: string, fallbackUrl: string): string {
  const match = assets.find((a) => a.name.toLowerCase() === filename.toLowerCase());
  return match?.browser_download_url ?? fallbackUrl;
}

async function copyString(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(ta);
  }
}

const CAPABILITIES = [
  {
    icon: Layers,
    title: 'Docker & Podman Unified',
    description:
      'Switch runtimes per instance, inspect daemon health, and start or stop Docker / Podman directly from DBM.',
  },
  {
    icon: Database,
    title: 'PostgreSQL & SQL Server',
    description:
      'First-class templates for Postgres 14–18, SQL Server 2022 Developer, and Azure SQL Edge (ARM64).',
  },
  {
    icon: HardDrive,
    title: 'Safe Versioned Volumes',
    description:
      'Auto-suggests free ports, derives version-scoped volume names, and preserves old data volumes on upgrades.',
  },
  {
    icon: Copy,
    title: 'Instant URI & .env Export',
    description:
      'Copy ready-to-paste connection URIs, backend .env blocks, or psql/sqlcmd commands with a single keystroke.',
  },
  {
    icon: ScrollText,
    title: 'Live Streaming Logs',
    description:
      'Tail container logs in real time with follow/pause toggle, live substring filtering, and copy-visible-lines.',
  },
  {
    icon: ShieldCheck,
    title: 'Single Source of Truth',
    description:
      'Plain .env instance files shared seamlessly by the Desktop app, Bubble Tea TUI, and headless CLI.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onOpenDemo,
}) => {
  const isLight = theme === 'paper-rack';
  const baseUrl = import.meta.env.BASE_URL;
  const detectedOS = useMemo(() => detectClientOS(), []);

  const [releaseInfo, setReleaseInfo] = useState<LatestReleaseInfo>({
    tagName: FALLBACK_VERSION,
    htmlUrl: LATEST_RELEASE_URL,
    assets: [],
  });
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('desktop');
  const [activeDesktopShotId, setActiveDesktopShotId] = useState<string>(
    DESKTOP_SCREENSHOTS[0].id
  );
  const [activeTuiShotId, setActiveTuiShotId] = useState<string>(TUI_SCREENSHOTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(LATEST_RELEASE_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data !== 'object') return;
        const tag = typeof data.tag_name === 'string' ? data.tag_name : FALLBACK_VERSION;
        const htmlUrl = typeof data.html_url === 'string' ? data.html_url : LATEST_RELEASE_URL;
        const assets: ReleaseAsset[] = Array.isArray(data.assets)
          ? data.assets
              .filter(
                (a: unknown): a is ReleaseAsset =>
                  Boolean(a) &&
                  typeof a === 'object' &&
                  typeof (a as ReleaseAsset).name === 'string' &&
                  typeof (a as ReleaseAsset).browser_download_url === 'string'
              )
              .map((a: ReleaseAsset) => ({
                name: a.name,
                browser_download_url: a.browser_download_url,
              }))
          : [];
        setReleaseInfo({ tagName: tag, htmlUrl, assets });
      })
      .catch(() => {
        // Keep static fallback links when offline or rate-limited
      });
    return () => {
      active = false;
    };
  }, []);

  const activeDesktopShot =
    DESKTOP_SCREENSHOTS.find((s) => s.id === activeDesktopShotId) ?? DESKTOP_SCREENSHOTS[0];
  const activeTuiShot =
    TUI_SCREENSHOTS.find((s) => s.id === activeTuiShotId) ?? TUI_SCREENSHOTS[0];

  const heroScreenshotSrc = isLight
    ? `${baseUrl}screenshots/06-desktop-paper.png`
    : `${baseUrl}screenshots/05-desktop-obsidian.png`;

  const handleCopy = async (id: string, text: string) => {
    try {
      await copyString(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const downloadCards = useMemo(() => {
    const fb = releaseInfo.htmlUrl;
    const assets = releaseInfo.assets;
    return [
      {
        id: 'windows' as const,
        os: 'Windows x64',
        badge: 'Installer + Portable',
        primaryLabel: 'Download Setup (.exe)',
        primaryHint: 'Inno Setup · Desktop + CLI/TUI + PATH',
        primaryUrl: resolveAssetUrl(assets, 'db-manager_Windows_x86_64-setup.exe', fb),
        secondary: [
          {
            label: 'Desktop Portable (.zip)',
            url: resolveAssetUrl(assets, 'db-manager-desktop_Windows_x86_64.zip', fb),
          },
          {
            label: 'CLI / TUI Only (.zip)',
            url: resolveAssetUrl(assets, 'db-manager_windows_amd64.zip', fb),
          },
        ],
      },
      {
        id: 'linux' as const,
        os: 'Linux',
        badge: 'x64 & ARM64',
        primaryLabel: 'Download Desktop x64 (.tar.gz)',
        primaryHint: 'WebKit2GTK 4.1 · Portable archive',
        primaryUrl: resolveAssetUrl(assets, 'db-manager-desktop_Linux_x86_64.tar.gz', fb),
        secondary: [
          {
            label: 'CLI / TUI x64 (.tar.gz)',
            url: resolveAssetUrl(assets, 'db-manager_linux_amd64.tar.gz', fb),
          },
          {
            label: 'CLI / TUI ARM64 (.tar.gz)',
            url: resolveAssetUrl(assets, 'db-manager_linux_arm64.tar.gz', fb),
          },
        ],
      },
      {
        id: 'macos' as const,
        os: 'macOS',
        badge: 'Apple Silicon & Intel',
        primaryLabel: 'Download Desktop ARM64 (.zip)',
        primaryHint: 'Native .app bundle for Apple Silicon',
        primaryUrl: resolveAssetUrl(assets, 'db-manager-desktop_Darwin_arm64.zip', fb),
        secondary: [
          {
            label: 'CLI / TUI ARM64 (.tar.gz)',
            url: resolveAssetUrl(assets, 'db-manager_darwin_arm64.tar.gz', fb),
          },
          {
            label: 'CLI / TUI Intel (.tar.gz)',
            url: resolveAssetUrl(assets, 'db-manager_darwin_amd64.tar.gz', fb),
          },
        ],
      },
    ];
  }, [releaseInfo]);

  const quickSourceCmd = `git clone ${REPO_URL}.git && cd local-database-manager && go run ./cmd/db-manager`;

  const currentGalleryShots =
    showcaseTab === 'desktop' ? DESKTOP_SCREENSHOTS : TUI_SCREENSHOTS;
  const activeGalleryShot =
    showcaseTab === 'desktop' ? activeDesktopShot : activeTuiShot;
  const selectGalleryShot = (id: string) => {
    if (showcaseTab === 'desktop') {
      setActiveDesktopShotId(id);
    } else {
      setActiveTuiShotId(id);
    }
  };

  return (
    <div className="h-screen w-screen overflow-y-auto select-text bg-app text-ink-primary scroll-smooth">
      {/* Top Sticky Navigation */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-panel/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={`${baseUrl}dbm-icon.svg`}
              alt="DBM"
              width={24}
              height={24}
              className="w-6 h-6 shrink-0"
            />
            <span className="text-[14px] font-bold tracking-tight text-ink-primary">
              DBM
            </span>
            <span className="hidden sm:inline text-[12px] text-ink-muted truncate">
              Local Database Manager
            </span>
            <a
              href={releaseInfo.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-app border border-border-subtle text-ink-secondary hover:border-accent hover:text-accent transition-colors tabular-nums"
            >
              {releaseInfo.tagName}
            </a>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-[12.5px] text-ink-secondary">
            <a href="#interfaces" className="hover:text-ink-primary transition-colors">
              Interfaces
            </a>
            <a href="#showcase" className="hover:text-ink-primary transition-colors">
              Showcase
            </a>
            <a href="#capabilities" className="hover:text-ink-primary transition-colors">
              Features
            </a>
            <a href="#download" className="hover:text-ink-primary transition-colors">
              Download
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Live Demo</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={`Switch to ${isLight ? 'Obsidian Rack (Dark)' : 'Paper Rack (Light)'}`}
              aria-label={`Switch to ${isLight ? 'dark' : 'light'} theme`}
              className="p-2 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated border border-transparent hover:border-border-subtle transition-colors"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[12px] font-medium text-ink-secondary hover:text-ink-primary bg-app border border-border-subtle hover:border-border-strong transition-colors"
            >
              <span>GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Hero Section */}
        <section className="py-12 sm:py-16 border-b border-border-subtle space-y-10">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-accent-soft border border-accent/30 text-accent font-mono text-[11px] font-medium tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              <span>POSTGRESQL &amp; SQL SERVER · DOCKER &amp; PODMAN</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-ink-primary leading-[1.18]">
                Stop juggling ports and loose{' '}
                <span className="font-mono text-accent">docker-compose.yml</span>{' '}
                files.
              </h1>
              <p className="text-[14.5px] sm:text-[15.5px] text-ink-secondary leading-relaxed max-w-2xl">
                Centralized lifecycle management for local PostgreSQL and SQL Server databases.
                Run the native Desktop app, the Bubble Tea TUI, or headless CLI commands — all
                sharing one portable <code className="font-mono text-ink-primary">.env</code>{' '}
                workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-[13.5px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Monitor className="w-4 h-4" />
                <span>Try Interactive Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#download"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13.5px] font-semibold bg-surface text-ink-primary border border-border-strong hover:border-accent transition-colors"
              >
                <Download className="w-4 h-4 text-accent" />
                <span>Download {releaseInfo.tagName}</span>
              </a>

              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-[13px] font-medium text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors"
              >
                <span>Source Code</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[11.5px] font-mono text-ink-muted">
              <span>Go + Wails + React</span>
              <span aria-hidden="true">·</span>
              <span>Bubble Tea TUI</span>
              <span aria-hidden="true">·</span>
              <span>Windows · Linux · macOS</span>
              <span aria-hidden="true">·</span>
              <span>MIT License</span>
            </div>
          </div>

          {/* Full-width Real Desktop App Screenshot Window */}
          <div className="rounded-xl border border-border-strong bg-surface shadow-xl overflow-hidden">
            <div className="h-10 px-3.5 bg-panel border-b border-border-subtle flex items-center justify-between gap-3 text-[11.5px] font-mono">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-status-stopped/75 shrink-0" />
                <span className="w-2.5 h-2.5 rounded-full bg-status-starting/75 shrink-0" />
                <span className="w-2.5 h-2.5 rounded-full bg-status-ready/75 shrink-0" />
                <span className="ml-1.5 text-ink-primary font-semibold truncate">
                  DBM Desktop — {isLight ? 'Paper Rack' : 'Obsidian Rack'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-ink-secondary hover:text-ink-primary bg-app border border-border-subtle hover:border-border-strong transition-colors"
                >
                  {isLight ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                  <span>Preview {isLight ? 'Dark' : 'Light'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Open Interactive Sandbox</span>
                </button>
              </div>
            </div>

            <div className="relative group bg-app">
              <img
                src={heroScreenshotSrc}
                alt={`DBM Desktop App (${isLight ? 'Paper Rack light' : 'Obsidian Rack dark'} theme)`}
                className="w-full h-auto block"
              />
              {/* Subtle interactive hover overlay */}
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-white/90">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/50 border border-white/15 font-mono text-[10.5px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Interactive browser demo ready
                  </span>
                  <span className="hidden md:inline text-white/75">
                    Try starting containers, streaming logs, wizard &amp; Ctrl+K without installing.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-semibold bg-accent text-accent-ink hover:bg-accent-hover shadow-md transition-colors self-start sm:self-auto shrink-0"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Three Interfaces */}
        <section id="interfaces" className="py-14 border-b border-border-subtle space-y-6">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
              01 // Interfaces
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Three interfaces, one <span className="font-mono">instances/</span> folder
            </h2>
            <p className="text-[13.5px] text-ink-secondary max-w-2xl">
              Use whichever workflow fits the moment. Every instance is stored as a standard{' '}
              <code className="font-mono text-ink-primary">.env</code> file, so Desktop, TUI, and
              CLI stay 100% synchronized.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="rounded-xl bg-surface border border-border-subtle p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-accent-soft text-accent border border-accent/25">
                  <Monitor className="w-4 h-4" />
                </div>
                <h3 className="text-[15px] font-bold text-ink-primary">Native Desktop App</h3>
                <p className="text-[13px] text-ink-secondary leading-relaxed">
                  Built with Go + Wails native WebView. Includes Command Palette (<span className="kbd">Ctrl+K</span>),
                  resizable inspector, docked live logs, Obsidian &amp; Paper Rack themes, and built-in updates.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent hover:text-accent-hover transition-colors"
                >
                  <span>Try live demo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href="#showcase"
                  onClick={() => setShowcaseTab('desktop')}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink-primary transition-colors"
                >
                  <span>Screenshots</span>
                </a>
              </div>
            </article>

            <article className="rounded-xl bg-surface border border-border-subtle p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-status-ready-soft text-status-ready border border-status-ready/25">
                  <Terminal className="w-4 h-4" />
                </div>
                <h3 className="text-[15px] font-bold text-ink-primary">Interactive TUI</h3>
                <p className="text-[13px] text-ink-secondary leading-relaxed">
                  Keyboard-first Bubble Tea terminal UI with full feature parity: wizard, engine
                  control panel, live search (<span className="kbd">/</span>), docked action menu,
                  and streaming log viewer.
                </p>
              </div>
              <a
                href="#showcase"
                onClick={() => setShowcaseTab('tui')}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary hover:text-ink-primary pt-2 transition-colors self-start"
              >
                <span>View TUI screenshots</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </article>

            <article className="rounded-xl bg-surface border border-border-subtle p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-elevated text-ink-primary border border-border-strong">
                  <Command className="w-4 h-4" />
                </div>
                <h3 className="text-[15px] font-bold text-ink-primary">Headless CLI</h3>
                <p className="text-[13px] text-ink-secondary leading-relaxed">
                  Script-friendly subcommands (<code className="font-mono text-ink-primary">dbm up</code>,{' '}
                  <code className="font-mono text-ink-primary">dbm uri --copy</code>,{' '}
                  <code className="font-mono text-ink-primary">dbm env --copy</code>) ideal for
                  project bootstrap scripts and CI workflows.
                </p>
              </div>
              <a
                href="#showcase"
                onClick={() => setShowcaseTab('cli')}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary hover:text-ink-primary pt-2 transition-colors self-start"
              >
                <span>Explore CLI commands</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </article>
          </div>
        </section>

        {/* Desktop, TUI & CLI Showcase */}
        <section id="showcase" className="py-14 border-b border-border-subtle space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
                02 // Visual Tour
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
                Desktop, TUI &amp; CLI Showcase
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Interface showcase views"
              className="inline-flex flex-wrap p-1 rounded-lg bg-panel border border-border-subtle self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={showcaseTab === 'desktop'}
                onClick={() => setShowcaseTab('desktop')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                  showcaseTab === 'desktop'
                    ? 'bg-accent text-accent-ink'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop App</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showcaseTab === 'tui'}
                onClick={() => setShowcaseTab('tui')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                  showcaseTab === 'tui'
                    ? 'bg-accent text-accent-ink'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Interactive TUI</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showcaseTab === 'cli'}
                onClick={() => setShowcaseTab('cli')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                  showcaseTab === 'cli'
                    ? 'bg-accent text-accent-ink'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>Headless CLI</span>
              </button>
            </div>
          </div>

          {showcaseTab !== 'cli' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Screenshot selector list */}
              <div className="lg:col-span-4 space-y-2">
                {currentGalleryShots.map((shot) => {
                  const active = shot.id === activeGalleryShot.id;
                  return (
                    <button
                      key={shot.id}
                      type="button"
                      onClick={() => selectGalleryShot(shot.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-surface border-accent shadow-sm'
                          : 'bg-panel/60 border-border-subtle hover:border-border-strong hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink-primary">
                          {shot.title}
                        </span>
                        <span className="kbd">{shot.shortcut}</span>
                      </div>
                      <p className="mt-1 text-[12px] text-ink-secondary leading-relaxed">
                        {shot.caption}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Screenshot viewer frame */}
              <div className="lg:col-span-8 rounded-xl border border-border-strong bg-surface overflow-hidden shadow-md">
                <div className="h-9 px-3.5 bg-panel border-b border-border-subtle flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-status-stopped/70 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-status-starting/70 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-status-ready/70 shrink-0" />
                    <span className="ml-2 text-ink-secondary truncate">
                      {showcaseTab === 'desktop' ? 'dbm-desktop' : 'dbm'} — {activeGalleryShot.title}
                    </span>
                  </div>
                  {showcaseTab === 'desktop' ? (
                    <button
                      type="button"
                      onClick={onOpenDemo}
                      className="inline-flex items-center gap-1 text-accent hover:text-accent-hover font-semibold shrink-0"
                    >
                      <span>Try live</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="shrink-0">{activeGalleryShot.shortcut}</span>
                  )}
                </div>
                <div className="bg-[#0d0e10] p-2 sm:p-3 flex items-center justify-center">
                  <img
                    src={`${baseUrl}${activeGalleryShot.file}`}
                    alt={activeGalleryShot.title}
                    className="w-full h-auto rounded-md border border-border-subtle/50"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border-strong bg-surface overflow-hidden">
              <div className="px-4 py-2.5 bg-panel border-b border-border-subtle flex items-center justify-between text-[11.5px] font-mono text-ink-muted">
                <span>$ dbm — Headless CLI Reference</span>
                <span className="text-accent">Zero-TUI subcommands</span>
              </div>
              <div className="divide-y divide-border-subtle">
                {CLI_COMMANDS.map((item) => {
                  const isCopied = copiedId === item.command;
                  return (
                    <div
                      key={item.command}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-hover transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 min-w-0">
                        <code className="font-mono text-[12.5px] font-semibold text-accent shrink-0">
                          $ {item.command}
                        </code>
                        <span className="text-[12.5px] text-ink-secondary truncate">
                          {item.description}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(item.command, item.command)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors self-start sm:self-auto shrink-0 ${
                          isCopied
                            ? 'bg-status-ready-soft border-status-ready text-status-ready'
                            : 'bg-app border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong'
                        }`}
                      >
                        {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Capabilities Grid */}
        <section id="capabilities" className="py-14 border-b border-border-subtle space-y-6">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
              03 // Capabilities
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Built for everyday backend development
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CAPABILITIES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-xl bg-surface border border-border-subtle p-5 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-md bg-app border border-border-subtle text-accent">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-[13.5px] font-semibold text-ink-primary">{title}</h3>
                </div>
                <p className="text-[12.5px] text-ink-secondary leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Download Section */}
        <section id="download" className="py-14 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
                04 // Download
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
                Get DBM <span className="font-mono text-accent">{releaseInfo.tagName}</span>
              </h2>
              <p className="text-[13px] text-ink-secondary">
                Prebuilt binaries with SHA-256 checksums published automatically via GitHub Releases.
              </p>
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent hover:text-accent-hover transition-colors self-start"
            >
              <span>All releases &amp; checksums</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {downloadCards.map((card) => {
              const isRecommended = detectedOS === card.id;
              return (
                <div
                  key={card.id}
                  className={`rounded-xl p-5 flex flex-col justify-between gap-4 border ${
                    isRecommended
                      ? 'bg-surface border-accent shadow-sm'
                      : 'bg-surface border-border-subtle'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-bold text-ink-primary">{card.os}</h3>
                      {isRecommended ? (
                        <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent border border-accent/30 font-semibold">
                          Your OS
                        </span>
                      ) : (
                        <span className="font-mono text-[10.5px] text-ink-muted">
                          {card.badge}
                        </span>
                      )}
                    </div>

                    <a
                      href={card.primaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
                        isRecommended
                          ? 'bg-accent text-accent-ink hover:bg-accent-hover'
                          : 'bg-panel text-ink-primary border border-border-strong hover:border-accent'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{card.primaryLabel}</span>
                    </a>
                    <p className="text-[11.5px] text-ink-muted">{card.primaryHint}</p>
                  </div>

                  <div className="pt-3 border-t border-border-subtle space-y-1.5">
                    {card.secondary.map((alt) => (
                      <a
                        key={alt.label}
                        href={alt.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between text-[12px] text-ink-secondary hover:text-accent transition-colors py-0.5"
                      >
                        <span>{alt.label}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick build from source strip */}
          <div className="rounded-xl bg-panel border border-border-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-ink-muted">
                Or run from source (Go 1.24+)
              </div>
              <code className="block font-mono text-[12px] text-ink-primary overflow-x-auto whitespace-nowrap">
                {quickSourceCmd}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('source-cmd', quickSourceCmd)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-mono border transition-colors shrink-0 self-start sm:self-center ${
                copiedId === 'source-cmd'
                  ? 'bg-status-ready-soft border-status-ready text-status-ready'
                  : 'bg-app border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong'
              }`}
            >
              {copiedId === 'source-cmd' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'source-cmd' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-subtle bg-panel/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-ink-muted">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-ink-secondary">
              DBM · Local Database Manager
            </span>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-primary transition-colors"
            >
              GitHub
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-primary transition-colors"
            >
              Releases
            </a>
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-primary transition-colors"
            >
              Issues
            </a>
            <a
              href={LICENSE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-primary transition-colors"
            >
              MIT License
            </a>
          </div>

          <button
            type="button"
            onClick={onOpenDemo}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent hover:text-accent-hover transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Interactive Demo</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
