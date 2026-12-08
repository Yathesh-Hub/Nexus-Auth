'use strict';
const { verifyToken } = require('../utils/jwt');

function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.nexus_token;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const payload = verifyToken(token);
    if (payload.purpose !== 'auth') {
      return res.status(401).json({ success: false, message: 'Invalid authentication token' });
    }
    req.user = payload;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid authentication token' });
  }
}

module.exports = { requireAuth };
