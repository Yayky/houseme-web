// Helpers for serving the teammate's static HTML pages with server-side values.
const fs = require('node:fs/promises');
const path = require('node:path');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Replaces exactly one placeholder; fails loudly if the frontend file changed,
// so the login never silently runs without a CSRF token.
function replaceOnce(html, placeholder, replacement, fileName) {
  if (!html.includes(placeholder)) {
    throw new Error(`${fileName}: expected placeholder not found: ${placeholder}`);
  }
  return html.replace(placeholder, () => replacement);
}

// The frontend's login.html with the CSRF token and an optional error message.
async function renderLoginPage(frontendDir, { csrfToken, error }) {
  let html = await fs.readFile(path.join(frontendDir, 'login.html'), 'utf8');
  html = replaceOnce(html, 'name="_csrf" value=""',
    `name="_csrf" value="${escapeHtml(csrfToken)}"`, 'login.html');
  if (error) {
    html = replaceOnce(html, '<p class="loginerror" role="alert" hidden></p>',
      `<p class="loginerror" role="alert">${escapeHtml(error)}</p>`, 'login.html');
  }
  return html;
}

module.exports = { escapeHtml, renderLoginPage };
