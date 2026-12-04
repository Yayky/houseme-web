const securityLog = require('../utils/securityLog');

// Only one role exists (admin), so "logged in" means "is admin".
// The check is always done on the server, never only in the frontend.
function requireAdmin(req, res, next) {
  if (req.session?.admin) return next();
  securityLog('unauthorized_access', req);
  // Data requests from JavaScript get a status code instead of the login page.
  if (req.originalUrl.startsWith('/admin/data/')) {
    return res.status(401).json({ error: 'Login required.' });
  }
  return res.redirect('/login');
}

module.exports = { requireAdmin };
