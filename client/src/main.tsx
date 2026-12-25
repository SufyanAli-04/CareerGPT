import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { initMonitoring } from './monitoring';

initMonitoring(); // optional: only active when VITE_SENTRY_DSN is set



createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
