const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const MemoryStore = require('memorystore')(session);
const pool = require('./config/database');
const { csrfProtection } = require('./middleware/csrf');
const authRoutes = require('./routes/auth');
const createAdminRouter = require('./routes/admin');
const dataRoutes = require('./routes/data');

const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
// Bind to localhost only: in production Nginx is the only entry point.
const HOST = process.env.HOST || '127.0.0.1';
// The teammate's static frontend (HTML/CSS/JS). Configurable for deployment.
const FRONTEND_DIR = process.env.FRONTEND_DIR || path.join(__dirname, '..', 'html');
const SESSION_COOKIE_NAME = 'houseme.sid';

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must be set and at least 32 characters long.');
}
// Secure cookies behind Nginx only work when Express trusts the local proxy
// (X-Forwarded-Proto: https). Without it, login would silently fail in production.
if (isProduction && process.env.TRUST_PROXY !== 'loopback') {
  throw new Error('In production TRUST_PROXY must be set to "loopback" (Express behind Nginx).');
}

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('sessionCookieName', SESSION_COOKIE_NAME);
app.set('frontendDir', FRONTEND_DIR);
app.disable('x-powered-by');

// Behind Nginx on the same host: trust only the local proxy for req.ip / HTTPS detection.
if (process.env.TRUST_PROXY === 'loopback') app.set('trust proxy', 'loopback');

// Security headers incl. Content Security Policy (only same-origin scripts).
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Upgrading to HTTPS breaks plain-HTTP local development.
        upgradeInsecureRequests: isProduction ? [] : null,
        // The 3D model viewer (model-viewer / three.js) loads the textures embedded
        // in house.glb through blob: URLs created by its own same-origin script.
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'blob:'],
      },
    },
  })
);

// Public frontend files. Only this folder is served, never the backend code.
// Admin files are excluded here and served only by the admin router after login.
// login.html is rendered by the auth router (it needs a CSRF token).
const PROTECTED_FILES = new Set(['admindashboard.html', 'adminstatus.json', 'login.html']);
const serveFrontend = express.static(FRONTEND_DIR, { index: 'index.html' });
app.use((req, res, next) => {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    return res.status(400).type('text').send('Bad request');
  }
  if (PROTECTED_FILES.has(path.posix.basename(decodedPath).toLowerCase())) return next();
  return serveFrontend(req, res, next);
});

// Stylesheet of the admin pages (backend-owned, public, no secrets).
app.use('/admin-assets', express.static(path.join(__dirname, 'public')));

// Health check for monitoring: confirms that MySQL authentication and a query work.
app.get('/health', async (req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.type('text').send('ok');
  } catch (err) {
    console.error('[db] health check failed:', err.code || err.message);
    res.status(503).type('text').send('database unavailable');
  }
});

// Public read-only data for the dashboard (no session needed).
app.use('/data', dataRoutes);

app.use(express.urlencoded({ extended: false, limit: '10kb' }));

app.use(
  session({
    name: SESSION_COOKIE_NAME,
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true, // idle timeout: expiry is renewed on each request
    // In-memory store with automatic cleanup of expired sessions (single process).
    // Sessions are lost when the backend restarts; admins then log in again.
    store: new MemoryStore({ checkPeriod: 15 * 60 * 1000 }),
    cookie: {
      httpOnly: true,
      secure: isProduction, // HTTPS only in production
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000, // 1 hour of inactivity
    },
  })
);

// Every POST/PUT/PATCH/DELETE below this line needs a valid CSRF token.
app.use(csrfProtection);

app.use(authRoutes);
app.use(createAdminRouter(FRONTEND_DIR));

app.use((req, res) => {
  res.status(404).type('text').send('Not found');
});

// Central error handler: no stack traces or SQL errors to the client.
app.use((err, req, res, next) => {
  console.error('[app] unhandled error:', isProduction ? err.message : err);
  res.status(500).type('text').send('Internal server error');
});

app.listen(PORT, HOST, () => {
  console.log(`HouseMe backend listening on http://${HOST}:${PORT}`);
});
