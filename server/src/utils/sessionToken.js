const crypto = require('node:crypto');

function signSessionToken(sessionId, secret) {
  if (!sessionId || !secret) {
    return '';
  }
  const sig = crypto
    .createHmac('sha256', secret)
    .update(String(sessionId))
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySessionToken(token, secret) {
  if (typeof token !== 'string' || !secret) {
    return null;
  }
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) {
    return null;
  }
  const sessionId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!sessionId || !sig) {
    return null;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(sessionId)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  return sessionId;
}

module.exports = {
  signSessionToken,
  verifySessionToken,
};
