import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import connectDB from './config/db';
import { env } from './config/env';
import errorHandler from './middleware/errorHandler';

// Routes
import authRoutes from './routes/authRoutes';
import resumeRoutes from './routes/resumeRoutes';
import chatbotRoutes from './routes/chatbotRoutes';
import interviewRoutes from './routes/interviewRoutes';
import roadmapRoutes from './routes/roadmapRoutes';
import notesRoutes from './routes/notesRoutes';
import jobsRoutes from './routes/jobsRoutes';
import stripeRoutes from './routes/stripeRoutes';
import usageRoutes from './routes/usageRoutes';
import { stripeWebhook } from './controllers/stripeController';
import adminRoutes from './routes/adminRoutes';
import bookingRoutes from './routes/bookingRoutes';
import { securityHeaders } from './middleware/securityHeaders';
import { initMonitoring, requestMonitor } from './services/monitoring';

initMonitoring(); // optional; does nothing unless SENTRY_DSN is set

const app = express();
app.set('env', env.IS_PRODUCTION ? 'production' : 'development'); // Express itself prints stack traces whenever its own env is not "production"
app.use(requestMonitor); // remembers the route for error reports and logs every 5xx
app.use(securityHeaders); // first after that, so every response (errors and 404s included) carries the headers

// Ensure DB connection middleware for serverless
app.use(async (req, res, next) => {
  if (req.path === '/' || req.path === '/api/health') {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (err: any) {
    console.error('DB middleware error:', err.message);
    // 503 = temporarily unavailable; the client can safely retry.
    res.status(503).json({
      success: false,
      message: 'Database is temporarily unavailable. Please try again in a moment.',
      ...(env.DEBUG ? { detail: err.message } : {}),
    });
  }
});

// ─── Middleware ────────────────────────────────────────────────────────────────
// CORS: only the frontend(s) listed in CLIENT_URL may call this API from a browser. The old rule answered "yes" to every
// origin (and to every *.vercel.app site), so any web page could make a visitor's browser talk to the API.
// Local development ports are allowed only outside production.
const allowedOrigins = env.CLIENT_URL
  ? env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, '')).filter(Boolean)
  : [];
const isLocalOrigin = (o: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
if (env.IS_PRODUCTION && !allowedOrigins.some((o) => o.startsWith('https://'))) {
  console.warn('⚠️  CLIENT_URL is not set to your https frontend URL, so browsers on your site will be blocked by CORS.');
}

app.disable('x-powered-by'); // do not advertise the framework
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // not a browser (curl, server-to-server, Stripe): CORS does not apply
      const clean = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(clean) || (!env.IS_PRODUCTION && isLocalOrigin(clean))) return callback(null, true);
      return callback(null, false); // no CORS headers, so the browser refuses to read the response
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false, // the app sends a Bearer token, not cookies
    maxAge: 600,
  })
);
// Stripe needs the exact raw bytes to verify its signature, so this goes BEFORE express.json().
app.post('/api/stripe/webhook', express.raw({ type: 'application/json', limit: '256kb' }), stripeWebhook);
// Request size limits. The profile picture arrives as a data URL (up to 2 MB image), so only that route gets a bigger limit.
// A parser that already read the body is skipped by the next one, so this must come first.
app.put('/api/auth/profile', express.json({ limit: '3mb' }));
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
// Express 5 leaves req.body undefined when a request has no (or a non-JSON) body. Give handlers an empty object so they answer 400, not 500.
app.use((req, _res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
if (env.DEBUG) app.use(morgan('dev')); // request logging is a development aid only

// ─── Root Route ───────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({ status: 'OK', message: 'CareerGPT API is live and running 🚀' });
});

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/roadmap', roadmapRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/stripe', stripeRoutes);
app.use('/api/usage', usageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bookings', bookingRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  let dbStatus = 'Disconnected';
  try {
    await connectDB();
    dbStatus = 'Connected';
  } catch (e: any) {
    console.error('Health check: database error:', e.message);
    dbStatus = 'Unavailable'; // the reason goes to the server log, not to anyone who opens this URL
  }
  res.json({ status: 'OK', message: 'CareerGPT API is running 🚀', database: dbStatus });
});

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ─── Error Handler (must be last) ─────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
// Listen only when this file is run directly (npm run dev / npm start). On Vercel the app is imported, and tests import it too.
if (!process.env.VERCEL && require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`🚀 Server running on http://localhost:${env.PORT} in ${env.NODE_ENV} mode`);
  });
}

export default app;
