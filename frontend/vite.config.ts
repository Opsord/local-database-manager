import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsSourceDir = path.resolve(__dirname, '../docs/screenshots');

function demoScreenshotsPlugin(base: string): Plugin {
  return {
    name: 'dbm-demo-screenshots',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url ?? '').split('?')[0];
        const prefix = `${base}screenshots/`;
        if (!reqPath.startsWith(prefix)) {
          next();
          return;
        }
        const fileName = path.basename(reqPath.slice(prefix.length));
        const filePath = path.join(screenshotsSourceDir, fileName);
        if (!fs.existsSync(filePath)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'image/png');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      if (!fs.existsSync(screenshotsSourceDir)) return;
      const outDir = path.resolve(__dirname, 'dist/screenshots');
      fs.mkdirSync(outDir, { recursive: true });
      for (const entry of fs.readdirSync(screenshotsSourceDir)) {
        if (entry.toLowerCase().endsWith('.png')) {
          fs.copyFileSync(
            path.join(screenshotsSourceDir, entry),
            path.join(outDir, entry)
          );
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const isDemo = mode === 'demo' || process.env.VITE_DEMO_MODE === 'true';
  const normalizedBasePath = (process.env.VITE_BASE_PATH ?? '')
    .trim()
    .split('/')
    .filter(Boolean)
    .join('/');
  const base = normalizedBasePath ? `/${normalizedBasePath}/` : '/';

  return {
    base,
    define: {
      'import.meta.env.VITE_DEMO_MODE': JSON.stringify(isDemo ? 'true' : 'false'),
    },
    plugins: [react(), ...(isDemo ? [demoScreenshotsPlugin(base)] : [])],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
  };
});
