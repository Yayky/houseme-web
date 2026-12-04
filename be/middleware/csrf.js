// CSRF protection (synchronizer token pattern, token stored in the session).
// Every HTML form that sends a POST must include:
//   <input type="hidden" name="_csrf" value="<%= csrfToken %>">
const { csrfSync } = require('csrf-sync');
const securityLog = require('../utils/securityLog');

const { csrfSynchronisedProtection, generateToken } = csrfSync({
  getTokenFromRequest: (req) => req.body?._csrf,
});

// Validates the token on POST/PUT/PATCH/DELETE; GET requests pass through.
function csrfProtection(req, res, next) {
  csrfSynchronisedProtection(req, res, (err) => {
    if (err) {
      securityLog('csrf_rejected', req);
      return res.status(403).send('Invalid or missing CSRF token. Reload the page and try again.');
    }
    return next();
  });
}

// Makes a token available to every EJS view as `csrfToken`.
function exposeCsrfToken(req, res, next) {
  res.locals.csrfToken = generateToken(req);
  next();
}

module.exports = { csrfProtection, exposeCsrfToken };
