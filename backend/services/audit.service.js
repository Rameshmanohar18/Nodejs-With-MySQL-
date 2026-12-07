const { pool } = require('../config/db');

/**
 * Records an immutable tenant-scoped audit trail entry into audit_logs.
 */
async function logAudit(
  {
    organizationId = null,
    userId = null,
    action,
    entityType,
    entityId = null,
    details = null,
    ipAddress = null
  },
  dbClient = pool
) {
  await dbClient.execute(
    `INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      organizationId ? Number(organizationId) : null,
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
 * Lists audit logs strictly scoped to the caller's organization.
 */
async function getAuditLogs(organizationId, { page = 1, limit = 20, offset = 0, userId, entityType, action }) {
  const conditions = ['a.organization_id = ?'];
  const params = [Number(organizationId)];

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

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM audit_logs a ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      a.audit_id AS auditId,
      a.organization_id AS organizationId,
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
