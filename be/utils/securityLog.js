// Minimal security event logger. Writes one JSON line per event to stdout,
// which systemd/journald collects in production.
// Never pass passwords, password hashes, session IDs or tokens to this function.
function securityLog(event, req, details = {}) {
  const entry = {
    time: new Date().toISOString(),
    type: 'security',
    event,
    ip: req?.ip,
    method: req?.method,
    path: req?.originalUrl,
    admin: req?.session?.admin?.username,
    ...details,
  };
  console.log(JSON.stringify(entry));
}

module.exports = securityLog;
