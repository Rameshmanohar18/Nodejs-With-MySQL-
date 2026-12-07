const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

/**
 * Sets or updates an employee's monthly sales target (UPSERT).
 */
async function upsertTarget(
  { employeeId, targetMonth, targetAmount },
  actorUserId = null,
  ipAddress = null
) {
  const [empRows] = await pool.execute(
    'SELECT employee_id, employee_name FROM employees WHERE employee_id = ? AND deleted_at IS NULL',
    [Number(employeeId)]
  );
  if (empRows.length === 0) {
    throw new AppError(404, `Employee with id ${employeeId} not found.`);
  }

  await pool.execute(
    `INSERT INTO employee_targets (employee_id, target_month, target_amount)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE target_amount = VALUES(target_amount)`,
    [Number(employeeId), targetMonth, Number(targetAmount)]
  );

  const [rows] = await pool.execute(
    `SELECT
      t.target_id AS targetId,
      t.employee_id AS employeeId,
      e.employee_name AS employeeName,
      t.target_month AS targetMonth,
      t.target_amount AS targetAmount,
      t.created_at AS createdAt,
      t.updated_at AS updatedAt
     FROM employee_targets t
     INNER JOIN employees e ON t.employee_id = e.employee_id
     WHERE t.employee_id = ? AND t.target_month = ?`,
    [Number(employeeId), targetMonth]
  );

  await logAudit({
    userId: actorUserId,
    action: 'UPSERT_TARGET',
    entityType: 'employee_target',
    entityId: rows[0].targetId,
    details: { employeeId, targetMonth, targetAmount },
    ipAddress
  });

  return rows[0];
}

/**
 * Compares employee monthly sales targets against actual sales.
 */
async function getTargetsVsActual({ month, employeeId, achievedOnly } = {}) {
  const conditions = ['e.deleted_at IS NULL'];
  const params = [];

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
      d.department_name AS department,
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
    INNER JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN orders o
      ON e.employee_id = o.employee_id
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
