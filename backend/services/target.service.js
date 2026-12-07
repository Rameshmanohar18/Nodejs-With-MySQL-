const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

async function upsertTarget(
  organizationId,
  { employeeId, targetMonth, targetAmount },
  actorUserId = null,
  ipAddress = null
) {
  const [empRows] = await pool.execute(
    'SELECT employee_id, employee_name FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
    [Number(employeeId), Number(organizationId)]
  );
  if (empRows.length === 0) {
    throw new AppError(404, `Employee with id ${employeeId} not found in your organization.`);
  }

  await pool.execute(
    `INSERT INTO employee_targets (organization_id, employee_id, target_month, target_amount)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE target_amount = VALUES(target_amount)`,
    [Number(organizationId), Number(employeeId), targetMonth, Number(targetAmount)]
  );

  const [rows] = await pool.execute(
    `SELECT
      t.target_id AS targetId,
      t.organization_id AS organizationId,
      t.employee_id AS employeeId,
      e.employee_name AS employeeName,
      t.target_month AS targetMonth,
      t.target_amount AS targetAmount,
      t.created_at AS createdAt,
      t.updated_at AS updatedAt
     FROM employee_targets t
     INNER JOIN employees e ON t.employee_id = e.employee_id
     WHERE t.organization_id = ? AND t.employee_id = ? AND t.target_month = ?`,
    [Number(organizationId), Number(employeeId), targetMonth]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPSERT_TARGET',
    entityType: 'employee_target',
    entityId: rows[0].targetId,
    details: { employeeId, targetMonth, targetAmount },
    ipAddress
  });

  return rows[0];
}

async function getTargetsVsActual(organizationId, { month, employeeId, achievedOnly } = {}) {
  const conditions = ['t.organization_id = ?', 'e.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (month) {
    conditions.push('t.target_month = ?');
    params.push(month.trim());
  }
  if (employeeId !== undefined) {
    conditions.push('t.employee_id = ?');
    params.push(Number(employeeId));
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const havingClause =
    achievedOnly === 'true' || achievedOnly === true
      ? 'HAVING actualSales >= t.target_amount'
      : '';

  const [rows] = await pool.execute(
    `
    SELECT
      t.target_id AS targetId,
      t.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      t.target_month AS targetMonth,
      t.target_amount AS targetAmount,
      COALESCE(SUM(o.total_amount), 0) AS actualSales,
      ROUND(COALESCE(SUM(o.total_amount), 0) - t.target_amount, 2) AS variance,
      ROUND(COALESCE(SUM(o.total_amount), 0) * 100.0 / t.target_amount, 2) AS achievementPct,
      CASE
        WHEN COALESCE(SUM(o.total_amount), 0) >= t.target_amount THEN true
        ELSE false
      END AS achieved
    FROM employee_targets t
    INNER JOIN employees e ON t.employee_id = e.employee_id
    LEFT JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN orders o
      ON e.employee_id = o.employee_id
      AND o.organization_id = t.organization_id
      AND DATE_FORMAT(o.order_date, '%Y-%m') = t.target_month
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    ${whereClause}
    GROUP BY t.target_id, t.employee_id, e.employee_name, d.department_name, t.target_month, t.target_amount
    ${havingClause}
    ORDER BY t.target_month DESC, achievementPct DESC
    `,
    params
  );

  return rows;
}

module.exports = {
  upsertTarget,
  getTargetsVsActual
};
