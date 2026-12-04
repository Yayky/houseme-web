const pool = require('../config/database');

// Admin accounts live in houseme.Admins (admin_id, username, password_hash).
async function findAdminByUsername(username) {
  const [rows] = await pool.execute(
    'SELECT admin_id, username, password_hash FROM Admins WHERE username = ? LIMIT 1',
    [username]
  );
  return rows[0] || null;
}

module.exports = { findAdminByUsername };
