// Password verification for the hash formats stored in houseme.Admins.
//  - Argon2id ("$argon2id$..."): recommended format.
//  - Legacy unsalted SHA-256 (64 hex chars): current format of the existing accounts.
//    Supported for compatibility; should be replaced by Argon2id hashes.
const crypto = require('node:crypto');
const argon2 = require('argon2');

const SHA256_HEX = /^[0-9a-f]{64}$/i;

async function verifyPassword(storedHash, password) {
  if (typeof storedHash !== 'string' || typeof password !== 'string') return false;

  if (storedHash.startsWith('$argon2')) {
    try {
      return await argon2.verify(storedHash, password);
    } catch {
      return false;
    }
  }

  if (SHA256_HEX.test(storedHash)) {
    const expected = Buffer.from(storedHash.toLowerCase(), 'hex');
    const actual = crypto.createHash('sha256').update(password, 'utf8').digest();
    // Constant-time comparison: no timing hint about how many bytes matched.
    return crypto.timingSafeEqual(expected, actual);
  }

  return false; // unknown format: never accept
}

module.exports = { verifyPassword };
