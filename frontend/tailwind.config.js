/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        app: 'rgb(var(--c-bg-app) / <alpha-value>)',
        surface: 'rgb(var(--c-bg-surface) / <alpha-value>)',
        panel: 'rgb(var(--c-bg-panel) / <alpha-value>)',
        elevated: 'rgb(var(--c-bg-elevated) / <alpha-value>)',
        selected: 'rgb(var(--c-bg-selected) / <alpha-value>)',
        hover: 'rgb(var(--c-bg-hover) / <alpha-value>)',
        'border-subtle': 'rgb(var(--c-border-subtle) / <alpha-value>)',
        'border-strong': 'rgb(var(--c-border-strong) / <alpha-value>)',
        'border-active': 'rgb(var(--c-border-active) / <alpha-value>)',
        'ink-primary': 'rgb(var(--c-text-primary) / <alpha-value>)',
        'ink-secondary': 'rgb(var(--c-text-secondary) / <alpha-value>)',
        'ink-muted': 'rgb(var(--c-text-muted) / <alpha-value>)',
        accent: {
          DEFAULT: 'rgb(var(--c-accent-primary) / <alpha-value>)',
          hover: 'rgb(var(--c-accent-hover) / <alpha-value>)',
          ink: 'rgb(var(--c-accent-ink) / <alpha-value>)',
          soft: 'var(--accent-soft)',
        },
        status: {
          ready: 'rgb(var(--c-status-ready) / <alpha-value>)',
          'ready-soft': 'var(--status-ready-soft)',
          starting: 'rgb(var(--c-status-starting) / <alpha-value>)',
          'starting-soft': 'var(--status-starting-soft)',
          stopped: 'rgb(var(--c-status-stopped) / <alpha-value>)',
          'stopped-soft': 'var(--status-stopped-soft)',
          unknown: 'rgb(var(--c-status-unknown) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
};
