import { scrubEvent } from './scrub';

/**
 * Optional browser error tracking. Does nothing (and downloads nothing) unless VITE_SENTRY_DSN is set at build time.
 * The tracking code is a separate chunk that is fetched only when a DSN exists.
 */
type Reporter = (err: unknown) => void;
let report: Reporter | null = null;

export const initMonitoring = (): void => {
  const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
  if (!dsn || report) return;
  void import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE,
        tracesSampleRate: 0,
        beforeSend: (event) => scrubEvent(event as any),
      });
      report = (err) => Sentry.captureException(err);
    })
    .catch(() => undefined); // monitoring must never stop the app
};

/** Called from the page error boundary. Safe to call whether or not monitoring is on. */
export const reportError = (err: unknown): void => {
  try { report?.(err); } catch { /* ignore */ }
};
