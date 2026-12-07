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
      username: user.username,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * Registers a new user with bcrypt password hashing and role lookup.
 */
async function register({ username, email, password, roleName = 'sales', employeeId = null }, ipAddress = null) {
  const [roleRows] = await pool.execute('SELECT role_id, role_name FROM roles WHERE role_name = ?', [
    roleName
  ]);
  if (roleRows.length === 0) {
    throw new AppError(400, `Role "${roleName}" does not exist.`);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [result] = await pool.execute(
    `INSERT INTO users (username, email, password_hash, role_id, employee_id)
     VALUES (?, ?, ?, ?, ?)`,
    [
      username.trim(),
      email.trim().toLowerCase(),
      passwordHash,
      roleRows[0].role_id,
      employeeId !== null ? Number(employeeId) : null
    ]
  );

  const user = await getUserById(result.insertId);
  await logAudit({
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
 * Authenticates a user by username or email and returns a signed JWT.
 */
async function login({ username, email, password }, ipAddress = null) {
  const identifier = email ? email.trim().toLowerCase() : username.trim();
  const column = email ? 'u.email' : 'u.username';

  const [rows] = await pool.execute(
    `SELECT
      u.user_id AS userId,
      u.username,
      u.email,
      u.password_hash AS passwordHash,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      r.role_name AS role
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     WHERE ${column} = ?`,
    [identifier]
  );

  if (rows.length === 0) {
    throw new AppError(401, 'Invalid credentials.');
  }

  const userRecord = rows[0];
  if (!userRecord.isActive) {
    throw new AppError(403, 'Account is deactivated. Contact an administrator.');
  }

  const passwordValid = await bcrypt.compare(password, userRecord.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'Invalid credentials.');
  }

  const user = {
    userId: userRecord.userId,
    username: userRecord.username,
    email: userRecord.email,
    role: userRecord.role,
    employeeId: userRecord.employeeId,
    isActive: Boolean(userRecord.isActive)
  };

  await logAudit({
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
 * Records a user logout event in audit logs.
 */
async function logout(userId, ipAddress = null) {
  await logAudit({
    userId,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: userId,
    ipAddress
  });
  return { loggedOut: true };
}

/**
 * Fetches a single user profile without passwordHash.
 */
async function getUserById(userId) {
  const [rows] = await pool.execute(
    `SELECT
      u.user_id AS userId,
      u.username,
      u.email,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      e.employee_name AS employeeName,
      r.role_name AS role,
      u.created_at AS createdAt
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN employees e ON u.employee_id = e.employee_id
     WHERE u.user_id = ?`,
    [Number(userId)]
  );

  if (rows.length === 0) {
    throw new AppError(404, `User with id ${userId} not found.`);
  }

  return {
    ...rows[0],
    isActive: Boolean(rows[0].isActive)
  };
}

/**
 * Lists all user accounts (admin).
 */
async function getUsers() {
  const [rows] = await pool.execute(
    `SELECT
      u.user_id AS userId,
      u.username,
      u.email,
      u.is_active AS isActive,
      u.employee_id AS employeeId,
      r.role_name AS role,
      u.created_at AS createdAt
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     ORDER BY u.user_id ASC`
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

/**
 * Activates or deactivates a user account (admin).
 */
async function updateUserStatus(userId, isActive, actorUserId, ipAddress = null) {
  await getUserById(userId);
  await pool.execute('UPDATE users SET is_active = ? WHERE user_id = ?', [
    Boolean(isActive),
    Number(userId)
  ]);

  await logAudit({
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'user',
    entityId: userId,
    details: { isActive: Boolean(isActive) },
    ipAddress
  });

  return getUserById(userId);
}

/**
 * Updates a user's role (admin).
 */
async function updateUserRole(userId, roleName, actorUserId, ipAddress = null) {
  await getUserById(userId);
  const [roles] = await pool.execute('SELECT role_id FROM roles WHERE role_name = ?', [roleName]);
  if (roles.length === 0) {
    throw new AppError(400, `Role "${roleName}" does not exist.`);
  }

  await pool.execute('UPDATE users SET role_id = ? WHERE user_id = ?', [
    roles[0].role_id,
    Number(userId)
  ]);

  await logAudit({
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'user',
    entityId: userId,
    details: { roleName },
    ipAddress
  });

  return getUserById(userId);
}

module.exports = {
  register,
  login,
  logout,
  getUserById,
  getUsers,
  updateUserStatus,
  updateUserRole
};
