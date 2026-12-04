// MySQL connection pool (mysql2/promise).
// All settings come from environment variables, so the same code runs in
// development (through the SSH tunnel) and in production (direct LAN access).
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  // Only the variable names are printed, never their values.
  throw new Error(`Missing database environment variables: ${missing.join(', ')}`);
}

// TLS between Node.js and MySQL. DB_SSL_CA points to the MySQL server's CA
// certificate (path relative to the backend folder). The server certificate is
// verified against it, so the password is never sent to an untrusted server.
let ssl;
if (process.env.DB_SSL_CA) {
  const caPath = path.resolve(__dirname, '..', process.env.DB_SSL_CA);
  ssl = {
    ca: fs.readFileSync(caPath),
    rejectUnauthorized: true,
    verifyIdentity: true
  };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 10000,
  // Keep DATETIME values as returned by MySQL; avoids silent timezone shifts.
  dateStrings: true,
  // Never allow several statements in one query string (limits SQL injection impact).
  multipleStatements: false,
});

module.exports = pool;
