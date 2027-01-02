import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Download, RotateCcw } from 'lucide-react';
import App from '../App';
import { LATEST_RELEASE_URL, REPO_URL } from '../config/demo';
import { registerBackendOverride } from '../lib/backend';
import { createDemoController, type DemoController } from '../lib/demoBackend';
import type { ThemeId } from '../types';
import { LandingPage } from './LandingPage';

type DemoView = 'landing' | 'demo';

const THEME_STORAGE_KEY = 'dbm-desktop-theme';

function loadSavedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'paper-rack' || saved === 'obsidian-rack') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'obsidian-rack';
}

function readInitialView(): DemoView {
  if (typeof window === 'undefined') return 'landing';
  return window.location.hash.replace(/^#/, '').toLowerCase() === 'demo' ? 'demo' : 'landing';
}

let sharedDemoController: DemoController | null = null;
let sharedQuitHandler: (() => void) | null = null;

function ensureDemoController(): DemoController {
  if (!sharedDemoController) {
    sharedDemoController = createDemoController({
      onQuit: () => {
        sharedQuitHandler?.();
      },
    });
  }
  registerBackendOverride(sharedDemoController.override);
  return sharedDemoController;
}

export default function DemoShell() {
  const [view, setView] = useState<DemoView>(readInitialView);
  const [theme, setTheme] = useState<ThemeId>(loadSavedTheme);
  const [demoSessionKey, setDemoSessionKey] = useState<number>(0);

  const controllerRef = useRef<DemoController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = ensureDemoController();
  }

  useEffect(() => {
    sharedQuitHandler = () => {
      window.location.hash = '';
      setView('landing');
    };
    return () => {
      sharedQuitHandler = null;
    };
  }, []);

  // Keep theme synced when toggling from the Landing page
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme === 'paper-rack' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Sync theme back if user toggles it inside the Desktop Demo App
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'paper-rack' || attr === 'obsidian-rack') {
        setTheme((curr) => (curr === attr ? curr : attr));
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  // Support browser back/forward navigation between #demo and landing
  useEffect(() => {
    const onHashChange = () => {
      const next: DemoView =
        window.location.hash.replace(/^#/, '').toLowerCase() === 'demo' ? 'demo' : 'landing';
      setView(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openDemo = useCallback(() => {
    if (window.location.hash !== '#demo') {
      window.location.hash = 'demo';
    }
    setView('demo');
  }, []);

  const openLanding = useCallback(() => {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setView('landing');
  }, []);

  const handleResetDemo = useCallback(() => {
    controllerRef.current?.reset();
    setDemoSessionKey((k) => k + 1);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'obsidian-rack' ? 'paper-rack' : 'obsidian-rack'));
  }, []);

  if (view === 'landing') {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenDemo={openDemo}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-app text-ink-primary">
      {/* Compact Live Demo Banner */}
      <div className="h-8 shrink-0 px-3 bg-app border-b border-border-subtle flex items-center justify-between gap-3 text-[11px] select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openLanding}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-panel border border-border-subtle text-ink-secondary hover:text-ink-primary hover:border-border-strong transition-colors font-medium"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Overview</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent-soft border border-accent/30 text-accent font-mono text-[10px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span>LIVE DEMO</span>
          </span>

          <span className="hidden md:inline text-ink-muted truncate">
            Simulated Docker &amp; Podman sandbox — try <span className="kbd">Space</span>,{' '}
            <span className="kbd">n</span>, <span className="kbd">l</span>,{' '}
            <span className="kbd">e</span>, or <span className="kbd">Ctrl+K</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDemo}
            title="Reset demo instances and engines to initial state"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors font-medium"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>

          <a
            href={LATEST_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent text-accent-ink hover:bg-accent-hover transition-colors font-semibold"
          >
            <Download className="w-3 h-3" />
            <span>Download</span>
          </a>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-0.5 text-ink-muted hover:text-ink-primary transition-colors"
          >
            <span>GitHub</span>
            <ArrowUpRight className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Full Interactive Desktop App */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <App key={demoSessionKey} />
      </div>
    </div>
  );
}
