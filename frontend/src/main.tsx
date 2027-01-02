import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
import './index.css';
import App from './App';

const DemoShell =
  import.meta.env.VITE_DEMO_MODE === 'true'
    ? lazy(() => import('./components/DemoShell'))
    : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {DemoShell ? (
      <Suspense fallback={<div className="h-screen w-screen bg-app" />}>
        <DemoShell />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>
);
