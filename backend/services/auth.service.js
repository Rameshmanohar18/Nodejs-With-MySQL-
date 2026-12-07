const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { JWT_SECRET } = require('../middlewares/auth.middleware');
const { logAudit } = require('./audit.service');

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';

function signToken(user) {
  return jwt.sign(
    {
      userId: user.userId,
      organizationId: user.organizationId,
      username: user.username,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * Registers a user inside an active organization (defaults to org 1 if omitted).
 */
async function register(
  { organizationId, organizationSlug, username, email, password, roleName = 'sales', employeeId = null },
  ipAddress = null
) {
  let orgRows;
  if (organizationSlug) {
    [orgRows] = await pool.execute(
      'SELECT organization_id, status FROM organizations WHERE slug = ?',
      [organizationSlug.trim().toLowerCase()]
    );
  } else {
    const targetOrgId = organizationId ? Number(organizationId) : 1;
    [orgRows] = await pool.execute(
      'SELECT organization_id, status FROM organizations WHERE organization_id = ?',
      [targetOrgId]
    );
  }

  if (orgRows.length === 0) {
    throw new AppError(404, 'Target organization not found.');
  }
  if (orgRows[0].status !== 'active') {
    throw new AppError(403, 'Cannot register user in a suspended organization.');
  }
  const resolvedOrgId = orgRows[0].organization_id;

  if (employeeId !== null && employeeId !== undefined) {
    const [empRows] = await pool.execute(
      'SELECT employee_id FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [Number(employeeId), resolvedOrgId]
    );
    if (empRows.length === 0) {
      throw new AppError(400, 'Employee does not exist in the target organization.');
    }
  }

  const [roleRows] = await pool.execute('SELECT role_id, role_name FROM roles WHERE role_name = ?', [
    roleName
  ]);
  if (roleRows.length === 0) {
    throw new AppError(400, `Role "${roleName}" does not exist.`);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [result] = await pool.execute(
    `INSERT INTO users (organization_id, username, email, password_hash, role_id, employee_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      resolvedOrgId,
      username.trim(),
      email.trim().toLowerCase(),
      passwordHash,
      roleRows[0].role_id,
      employeeId !== null && employeeId !== undefined ? Number(employeeId) : null
    ]
  );

  const user = await getUserById(result.insertId, resolvedOrgId);
  await logAudit({
    organizationId: resolvedOrgId,
    userId: user.userId,
    action: 'REGISTER',
    entityType: 'user',
    entityId: user.userId,
    details: { username: user.username, role: user.role },
    ipAddress
  });

  const token = signToken(user);
  return { user, token };
}

/**
 * Authenticates a user by email or username (optionally scoped by organizationSlug) and issues JWT.
 */
async function login({ username, email, organizationSlug, password }, ipAddress = null) {
  let query;
  let params;

  const baseSelect = `
    SELECT
      u.user_id AS userId,
      u.organization_id AS organizationId,
      o.organization_name AS organizationName,
      o.slug AS organizationSlug,
      o.status AS organizationStatus,
      u.username,
      u.email,
      u.password_hash AS passwordHash,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      r.role_name AS role
    FROM users u
    INNER JOIN roles r ON u.role_id = r.role_id
    INNER JOIN organizations o ON u.organization_id = o.organization_id
  `;

  if (email) {
    query = `${baseSelect} WHERE u.email = ?`;
    params = [email.trim().toLowerCase()];
  } else if (organizationSlug) {
    query = `${baseSelect} WHERE u.username = ? AND o.slug = ?`;
    params = [username.trim(), organizationSlug.trim().toLowerCase()];
  } else {
    query = `${baseSelect} WHERE u.username = ? LIMIT 2`;
    params = [username.trim()];
  }

  const [rows] = await pool.execute(query, params);
  if (rows.length === 0) {
    throw new AppError(401, 'Invalid credentials.');
  }
  if (rows.length > 1) {
    throw new AppError(400, 'Multiple organizations match this username. Provide email or organizationSlug.');
  }

  const userRecord = rows[0];
  if (!userRecord.isActive) {
    throw new AppError(403, 'Account is deactivated. Contact an administrator.');
  }
  if (userRecord.organizationStatus !== 'active') {
    throw new AppError(403, 'Organization is suspended. Contact platform support.');
  }

  const passwordValid = await bcrypt.compare(password, userRecord.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'Invalid credentials.');
  }

  const user = {
    userId: userRecord.userId,
    organizationId: userRecord.organizationId,
    organizationName: userRecord.organizationName,
    organizationSlug: userRecord.organizationSlug,
    username: userRecord.username,
    email: userRecord.email,
    role: userRecord.role,
    employeeId: userRecord.employeeId,
    isActive: Boolean(userRecord.isActive)
  };

  await logAudit({
    organizationId: user.organizationId,
    userId: user.userId,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.userId,
    ipAddress
  });

  const token = signToken(user);
  return { user, token };
}

/**
 * Logs a user logout event in audit logs.
 */
async function logout(organizationId, userId, ipAddress = null) {
  await logAudit({
    organizationId,
    userId,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: userId,
    ipAddress
  });
  return { loggedOut: true };
}

/**
 * Fetches a user profile strictly scoped to organizationId.
 */
async function getUserById(userId, organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      u.user_id AS userId,
      u.organization_id AS organizationId,
      o.organization_name AS organizationName,
      o.slug AS organizationSlug,
      u.username,
      u.email,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      e.employee_name AS employeeName,
      r.role_name AS role,
      u.created_at AS createdAt
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     INNER JOIN organizations o ON u.organization_id = o.organization_id
     LEFT JOIN employees e ON u.employee_id = e.employee_id
     WHERE u.user_id = ? AND u.organization_id = ?`,
    [Number(userId), Number(organizationId)]
  );

  if (rows.length === 0) {
    throw new AppError(404, `User with id ${userId} not found in your organization.`);
  }

  return {
    ...rows[0],
    isActive: Boolean(rows[0].isActive)
  };
}

/**
 * Lists all users within the admin's organization.
 */
async function getUsers(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      u.user_id AS userId,
      u.organization_id AS organizationId,
      u.username,
      u.email,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      r.role_name AS role,
      u.created_at AS createdAt
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     WHERE u.organization_id = ?
     ORDER BY u.user_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

/**
 * Activates or deactivates a user inside the admin's organization.
 */
async function updateUserStatus(organizationId, userId, isActive, actorUserId, ipAddress = null) {
  await getUserById(userId, organizationId);
  await pool.execute(
    'UPDATE users SET is_active = ? WHERE user_id = ? AND organization_id = ?',
    [Boolean(isActive), Number(userId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'user',
    entityId: userId,
    details: { isActive: Boolean(isActive) },
    ipAddress
  });

  return getUserById(userId, organizationId);
}

/**
 * Updates a user's role inside the admin's organization.
 */
async function updateUserRole(organizationId, userId, roleName, actorUserId, ipAddress = null) {
  await getUserById(userId, organizationId);
  const [roles] = await pool.execute('SELECT role_id FROM roles WHERE role_name = ?', [roleName]);
  if (roles.length === 0) {
    throw new AppError(400, `Role "${roleName}" does not exist.`);
  }

  await pool.execute(
    'UPDATE users SET role_id = ? WHERE user_id = ? AND organization_id = ?',
    [roles[0].role_id, Number(userId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'user',
    entityId: userId,
    details: { roleName },
    ipAddress
  });

  return getUserById(userId, organizationId);
}

module.exports = {
  signToken,
  register,
  login,
  logout,
  getUserById,
  getUsers,
  updateUserStatus,
  updateUserRole
};
