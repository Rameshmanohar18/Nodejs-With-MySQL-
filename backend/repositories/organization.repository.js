const { pool } = require('../config/db');

/**
 * Repository for multi-tenant organizations, usage tracking, and tenant reports.
 */
async function findById(organizationId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      organization_id AS organizationId,
      organization_name AS organizationName,
      slug,
      email,
      plan,
      status,
      created_at AS createdAt,
      updated_at AS updatedAt
     FROM organizations
     WHERE organization_id = ?`,
    [Number(organizationId)]
  );
  return rows[0] || null;
}

async function createOrganizationRecord({ organizationName, slug, email, plan = 'standard' }, dbClient) {
  const [result] = await dbClient.execute(
    `INSERT INTO organizations (organization_name, slug, email, plan, status)
     VALUES (?, ?, ?, ?, 'active')`,
    [organizationName.trim(), slug.trim().toLowerCase(), email.trim().toLowerCase(), plan]
  );
  return result.insertId;
}

async function createAdminUser(
  { organizationId, username, email, passwordHash },
  dbClient
) {
  const [roles] = await dbClient.execute("SELECT role_id FROM roles WHERE role_name = 'admin'");
  const adminRoleId = roles[0].role_id;

  const [result] = await dbClient.execute(
    `INSERT INTO users (organization_id, username, email, password_hash, role_id, is_active)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [Number(organizationId), username.trim(), email.trim().toLowerCase(), passwordHash, adminRoleId]
  );
  return result.insertId;
}

async function updateStatus(organizationId, status, dbClient = pool) {
  await dbClient.execute('UPDATE organizations SET status = ? WHERE organization_id = ?', [
    status,
    Number(organizationId)
  ]);
  return findById(organizationId, dbClient);
}

async function getUsageMetrics(organizationId) {
  const [[usage]] = await pool.execute(
    `SELECT
      o.organization_id AS organizationId,
      o.organization_name AS organizationName,
      o.slug,
      o.plan,
      o.status,
      (SELECT COUNT(*) FROM departments d WHERE d.organization_id = o.organization_id) AS departmentsCount,
      (SELECT COUNT(*) FROM employees e WHERE e.organization_id = o.organization_id AND e.deleted_at IS NULL) AS employeesCount,
      (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.organization_id AND u.is_active = TRUE) AS activeUsersCount,
      (SELECT COUNT(*) FROM customers c WHERE c.organization_id = o.organization_id AND c.deleted_at IS NULL) AS customersCount,
      (SELECT COUNT(*) FROM leads l WHERE l.organization_id = o.organization_id) AS leadsCount,
      (SELECT COUNT(*) FROM products p WHERE p.organization_id = o.organization_id AND p.deleted_at IS NULL) AS productsCount,
      (SELECT COUNT(*) FROM orders ord WHERE ord.organization_id = o.organization_id AND ord.deleted_at IS NULL) AS ordersCount,
      (SELECT COALESCE(SUM(ord.total_amount), 0)
       FROM orders ord
       WHERE ord.organization_id = o.organization_id AND ord.status <> 'cancelled' AND ord.deleted_at IS NULL) AS netRevenue
     FROM organizations o
     WHERE o.organization_id = ?`,
    [Number(organizationId)]
  );
  return usage || null;
}

async function getOrganizationReport(organizationId) {
  const usage = await getUsageMetrics(organizationId);
  const [monthlyRevenue] = await pool.execute(
    `SELECT
      DATE_FORMAT(order_date, '%Y-%m') AS month,
      COUNT(*) AS ordersCount,
      COALESCE(SUM(total_amount), 0) AS revenue
     FROM orders
     WHERE organization_id = ? AND status <> 'cancelled' AND deleted_at IS NULL
     GROUP BY DATE_FORMAT(order_date, '%Y-%m')
     ORDER BY month ASC`,
    [Number(organizationId)]
  );
  const [leadStats] = await pool.execute(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(estimated_value), 0) AS pipelineValue
     FROM leads
     WHERE organization_id = ?
     GROUP BY status`,
    [Number(organizationId)]
  );

  return {
    usage,
    monthlyRevenue,
    leadPipeline: leadStats
  };
}

module.exports = {
  findById,
  createOrganizationRecord,
  createAdminUser,
  updateStatus,
  getUsageMetrics,
  getOrganizationReport
};
