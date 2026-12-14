// Role 3 (Mandipalli Vinay Eshwar Reddy - 252U1R9094): Auth Middleware (JWT Verification)
const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized, token missing'
    });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET); // { id, role, iat, exp }
    req.user = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized, token invalid or expired'
    });
  }
};

// Role-based access helper for admin-restricted operations
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role '${req.user ? req.user.role : 'unknown'}' is not authorized for this action`
      });
    }
    return next();
  };
};

module.exports = { protect, authorizeRoles };
