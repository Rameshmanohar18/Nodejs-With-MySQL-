const { pool } = require('../config/db');

/**
 * Records an immutable audit trail entry into audit_logs.
 * Accepts an optional transaction connection so critical mutations log atomically.
 */
async function logAudit(
  { userId = null, action, entityType, entityId = null, details = null, ipAddress = null },
  dbClient = pool
) {
  await dbClient.execute(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId ? Number(userId) : null,
      action,
      entityType,
      entityId !== null && entityId !== undefined ? String(entityId) : null,
      details ? JSON.stringify(details) : null,
      ipAddress
    ]
  );
}

/**
 * Lists audit logs with optional filters and pagination.
 */
async function getAuditLogs({ page = 1, limit = 20, offset = 0, userId, entityType, action }) {
  const conditions = [];
  const params = [];

  if (userId !== undefined) {
    conditions.push('a.user_id = ?');
    params.push(Number(userId));
  }
  if (entityType) {
    conditions.push('a.entity_type = ?');
    params.push(entityType.trim());
  }
  if (action) {
    conditions.push('a.action = ?');
    params.push(action.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM audit_logs a ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      a.audit_id AS auditId,
      a.user_id AS userId,
      u.username,
      r.role_name AS role,
      a.action,
      a.entity_type AS entityType,
      a.entity_id AS entityId,
      a.details,
      a.ip_address AS ipAddress,
      a.created_at AS createdAt
    FROM audit_logs a
    LEFT JOIN users u ON a.user_id = u.user_id
    LEFT JOIN roles r ON u.role_id = r.role_id
    ${whereClause}
    ORDER BY a.created_at DESC, a.audit_id DESC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    logs: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

module.exports = {
  logAudit,
  getAuditLogs
};
