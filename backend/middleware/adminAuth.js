const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

/**
 * Admin authentication middleware.
 *
 * Requires:
 *   - A valid JWT (x-auth-token header, Authorization: Bearer, cookie, or ?token=)
 *   - Token payload must include `role === 'admin'`
 *   - The referenced Admin document must still exist in MongoDB
 *
 * On success, sets `req.user` to the admin document (without password) and
 * calls next(). On failure, responds with 401.
 */
module.exports = async function adminAuth(req, res, next) {
  const token =
    req.header('x-auth-token') ||
    req.header('authorization')?.replace('Bearer ', '') ||
    req.cookies?.token ||
    req.query?.token;

  if (!token) {
    return res.status(401).json({
      success: false,
      msg: 'No authentication token, access denied',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Support both token shapes: { id, role } and { user: { id, role } }
    const payloadId = decoded.id || decoded.user?.id;
    const payloadRole = decoded.role || decoded.user?.role;

    if (!payloadId || payloadRole !== 'admin') {
      return res.status(403).json({
        success: false,
        msg: 'Admin access required',
      });
    }

    const admin = await Admin.findById(payloadId).select('-password');
    if (!admin) {
      return res.status(401).json({
        success: false,
        msg: 'Token is valid but admin no longer exists',
      });
    }

    req.user = admin;
    req.user.id = admin._id.toString();
    req.user.role = 'admin';
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        msg: 'Token expired, please login again',
      });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        msg: 'Invalid token, please login again',
      });
    }
    console.error('Admin authentication error:', err);
    return res.status(500).json({
      success: false,
      msg: 'Server authentication error',
    });
  }
};
