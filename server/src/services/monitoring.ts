import { AsyncLocalStorage } from 'async_hooks';
import { NextFunction, Request, Response } from 'express';

/**
 * Error monitoring.
 *
 * 1. Always on, no account needed: every 5xx response writes ONE JSON line to the server log
 *    ({"level":"error","event":"http.5xx",...}), which Vercel's log search and alerts can filter on.
 * 2. Optional Sentry: set SENTRY_DSN and every error the controllers log is also sent there, with the route attached.
 *
 * Nothing sensitive leaves the server: request bodies, headers, cookies, query strings, IPs and user details are
 * removed before sending, and only the route pattern and status are kept.
 */

type SentryModule = typeof import('@sentry/node');
let sentry: SentryModule | null = null;

interface RequestContext { method: string; route: () => string }

/** The route pattern (e.g. /api/notes/:id), never the real URL, so ids and tokens in paths are not reported. */
const patternOf = (req: Request): string => (req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : req.path.replace(/[a-f0-9]{24}/gi, ':id'));
const als = new AsyncLocalStorage<RequestContext>();

const SECRET_LIKE = /(authorization|cookie|token|password|secret|key|bearer)/i;

/** Removes everything that could identify a person or carry a secret. Exported so it can be tested. */
export const scrubEvent = <T extends Record<string, any>>(event: T): T => {
  const e: any = event;
  delete e.user;
  delete e.server_name;
  if (e.request) {
    const url = typeof e.request.url === 'string' ? e.request.url.split('?')[0] : undefined;
    e.request = { method: e.request.method, ...(url ? { url } : {}) };
  }
  if (e.contexts?.device) delete e.contexts.device;
  if (e.extra) for (const k of Object.keys(e.extra)) if (SECRET_LIKE.test(k)) delete e.extra[k];
  if (e.breadcrumbs) e.breadcrumbs = [];
  return e;
};

export const monitoringEnabled = (): boolean => !!sentry;

export const initMonitoring = (): void => {
  const dsn = (process.env.SENTRY_DSN || '').trim();
  if (!dsn || sentry) return;
  try {
    const s = require('@sentry/node') as SentryModule;
    s.init({
      dsn,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
      release: process.env.VERCEL_GIT_COMMIT_SHA,
      tracesSampleRate: 0,
      defaultIntegrations: false, // no automatic HTTP / console / process hooks: errors are reported explicitly below
      integrations: [],
      beforeSend: (event) => scrubEvent(event),
    });
    sentry = s;
    hookConsoleError();
    console.log(JSON.stringify({ level: 'info', event: 'monitoring.enabled', provider: 'sentry' }));
  } catch (err) {
    console.error('Error monitoring could not start (the app keeps running):', (err as Error).message);
  }
};

const seen = new WeakSet<object>();

/** Sends one error to Sentry, tagged with the route it happened on. Never throws. */
export const reportError = (err: unknown, extra?: Record<string, string>): void => {
  if (!sentry || !(err instanceof Error) || seen.has(err)) return;
  seen.add(err);
  const ctx = als.getStore();
  try {
    sentry.withScope((scope) => {
      if (ctx) { scope.setTag('route', `${ctx.method} ${ctx.route()}`); scope.setTag('method', ctx.method); }
      for (const [k, v] of Object.entries(extra || {})) scope.setTag(k, v);
      sentry!.captureException(err);
    });
  } catch { /* monitoring must never break a request */ }
};

/**
 * The controllers catch their own errors and log them with console.error(...), so that is where the real error objects
 * are. Wrap console.error once: it still prints exactly as before, and any Error it is given is also reported.
 */
const hookConsoleError = (): void => {
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    original(...args);
    for (const a of args) if (a instanceof Error) { reportError(a); break; }
  };
};

/** Express middleware: remembers which route a request is on, and logs + flushes monitoring for 5xx responses. */
export const requestMonitor = (req: Request, res: Response, next: NextFunction): void => {
  const started = Date.now();
  const store: RequestContext = { method: req.method, route: () => patternOf(req) };

  // On a serverless host the function can freeze right after the response ends, so a failing response waits
  // (at most 1.5 s) for the error report to be sent first. Healthy responses are never delayed.
  const end = res.end.bind(res) as (...a: any[]) => Response;
  (res as any).end = (...a: any[]) => {
    if (sentry && res.statusCode >= 500) {
      void sentry.flush(1500).catch(() => undefined).finally(() => end(...a));
      return res;
    }
    return end(...a);
  };

  res.on('finish', () => {
    const pattern = patternOf(req);
    if (res.statusCode >= 500) {
      console.log(JSON.stringify({
        level: 'error', event: 'http.5xx', method: req.method, route: pattern, status: res.statusCode, ms: Date.now() - started,
      }));
    }
  });

  als.run(store, next);
};
