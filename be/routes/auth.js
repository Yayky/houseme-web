const crypto = require('node:crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { findAdminByUsername } = require('../services/adminService');
const { verifyPassword } = require('../utils/password');
const securityLog = require('../utils/securityLog');
const { exposeCsrfToken } = require('../middleware/csrf');
const { renderLoginPage } = require('../utils/html');

const router = express.Router();

// Brute-force protection: max 5 failed login attempts per IP per 15 minutes.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    securityLog('login_rate_limited', req);
    sendLoginPage(req, res, 429, 'Too many login attempts. Try again in 15 minutes.');
  },
});

// Used when the username does not exist, so a failed lookup does the same work
// as a wrong password (prevents username enumeration via timing).
// Same format as the current accounts (SHA-256); switch to an Argon2id dummy
// hash once the stored hashes are migrated to Argon2id.
const DUMMY_HASH = crypto.createHash('sha256').update(crypto.randomBytes(32)).digest('hex');

const GENERIC_ERROR = 'Invalid username or password.';

// The frontend's login.html, filled in with the CSRF token and an optional error.
async function sendLoginPage(req, res, status, error) {
  try {
    const html = await renderLoginPage(req.app.get('frontendDir'), {
      csrfToken: res.locals.csrfToken,
      error,
    });
    res.status(status).set('Cache-Control', 'no-store').type('html').send(html);
  } catch (err) {
    console.error('[login] could not render login page:', err.message);
    res.status(500).type('text').send('Internal server error');
  }
}

function isValidInput(value, maxLength) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

// The static file name redirects to the server-rendered page (it needs a CSRF token).
router.get('/login.html', (req, res) => res.redirect('/login'));

router.get('/login', exposeCsrfToken, (req, res) => {
  if (req.session.admin) return res.redirect('/admin');
  sendLoginPage(req, res, 200, null);
});

router.post('/login', exposeCsrfToken, loginLimiter, async (req, res, next) => {
  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const password = req.body.password;

  if (!isValidInput(username, 64) || !isValidInput(password, 256)) {
    securityLog('login_failed', req, { reason: 'invalid_input' });
    return sendLoginPage(req, res, 400, GENERIC_ERROR);
  }

  try {
    const admin = await findAdminByUsername(username);
    const passwordOk = await verifyPassword(admin ? admin.password_hash : DUMMY_HASH, password);

    if (!admin || !passwordOk) {
      securityLog('login_failed', req, { username });
      return sendLoginPage(req, res, 401, GENERIC_ERROR);
    }

    // New session ID after login prevents session fixation.
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.admin = { id: admin.admin_id, username: admin.username };
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        securityLog('login_success', req);
        res.redirect('/admin');
      });
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res, next) => {
  const username = req.session.admin?.username;
  req.session.destroy((err) => {
    if (err) return next(err);
    securityLog('logout', req, { username });
    res.clearCookie(req.app.get('sessionCookieName'));
    res.redirect('/login');
  });
});

module.exports = router;
