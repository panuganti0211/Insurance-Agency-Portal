/**
 * Express middleware that ensures the caller has an active authenticated session.
 */
function requireAuth(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return next();
  }
  return res.status(401).json({ error: 'Authentication required' });
}

module.exports = { requireAuth };
