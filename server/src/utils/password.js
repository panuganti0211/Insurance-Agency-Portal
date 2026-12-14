const crypto = require('node:crypto');

const KEY_LENGTH = 64;

/**
 * Hash a plaintext password using scrypt with a random 16-byte salt.
 * @param {string} password
 * @returns {string}
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Verify a plaintext password against a stored salt:hash string.
 * @param {string} password
 * @param {string} storedHash
 * @returns {boolean}
 */
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }

  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) {
    return false;
  }

  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, KEY_LENGTH);

  if (keyBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
