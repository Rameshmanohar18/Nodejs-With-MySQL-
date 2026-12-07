const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_sales_analytics_jwt_secret_change_in_prod';

/**
 * Verifies Bearer JWT token, active user status, and active organization status.
 */
async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required. Provide a Bearer token.'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'Authentication token is empty.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (_err) {
      return next(new AppError(401, 'Invalid or expired authentication token.'));
    }

    const [rows] = await pool.execute(
      `SELECT
        u.user_id AS userId,
        u.organization_id AS organizationId,
        o.organization_name AS organizationName,
        o.slug AS organizationSlug,
        o.status AS organizationStatus,
        u.username,
        u.email,
        u.is_active AS isActive,
        u.employee_id AS employeeId,
        r.role_name AS role
       FROM users u
       INNER JOIN roles r ON u.role_id = r.role_id
       INNER JOIN organizations o ON u.organization_id = o.organization_id
       WHERE u.user_id = ?`,
      [Number(decoded.userId)]
    );

    if (rows.length === 0) {
      return next(new AppError(401, 'User account no longer exists.'));
    }

    const user = rows[0];
    if (!user.isActive) {
      return next(new AppError(403, 'User account is deactivated. Contact an administrator.'));
    }
    if (user.organizationStatus !== 'active') {
      return next(new AppError(403, 'Organization is suspended. Access denied.'));
    }

    req.user = {
      userId: user.userId,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      organizationSlug: user.organizationSlug,
      username: user.username,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Role-based access control middleware.
 */
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, `Forbidden: requires one of roles [${allowedRoles.join(', ')}].`)
      );
    }
    return next();
  };
}

/**
 * Prevents cross-organization access on organization-scoped :id routes.
 */
function ensureSameOrganization(paramName = 'id') {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (Number(req.params[paramName]) !== Number(req.user.organizationId)) {
      return next(new AppError(403, 'Cross-organization access denied.'));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
  ensureSameOrganization,
  JWT_SECRET
};
