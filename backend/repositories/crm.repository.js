const { pool } = require('../config/db');

/**
 * Repository for CRM leads, customer interactions, and CRM SQL analytics.
 */
async function findLeadById(organizationId, leadId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      l.lead_id AS leadId,
      l.organization_id AS organizationId,
      l.lead_name AS leadName,
      l.email,
      l.phone,
      l.company,
      l.city,
      l.source,
      l.status,
      l.assigned_to AS assignedTo,
      e.employee_name AS assignedToName,
      l.estimated_value AS estimatedValue,
      l.next_followup_at AS nextFollowupAt,
      l.converted_customer_id AS convertedCustomerId,
      l.converted_at AS convertedAt,
      l.created_at AS createdAt,
      l.updated_at AS updatedAt
     FROM leads l
     LEFT JOIN employees e ON l.assigned_to = e.employee_id
     WHERE l.lead_id = ? AND l.organization_id = ?`,
    [Number(leadId), Number(organizationId)]
  );
  return rows[0] || null;
}

async function listLeads(organizationId, { page = 1, limit = 20, offset = 0, status, assignedTo, source, search }) {
  const conditions = ['l.organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('l.status = ?');
    params.push(status);
  }
  if (assignedTo !== undefined) {
    conditions.push('l.assigned_to = ?');
    params.push(Number(assignedTo));
  }
  if (source) {
    conditions.push('l.source = ?');
    params.push(source.trim());
  }
  if (search) {
    conditions.push('(l.lead_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)');
    const p = `%${search.trim()}%`;
    params.push(p, p, p);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM leads l ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT
      l.lead_id AS leadId,
      l.lead_name AS leadName,
      l.email,
      l.phone,
      l.company,
      l.city,
      l.source,
      l.status,
      l.assigned_to AS assignedTo,
      e.employee_name AS assignedToName,
      l.estimated_value AS estimatedValue,
      l.next_followup_at AS nextFollowupAt,
      l.converted_customer_id AS convertedCustomerId,
      l.converted_at AS convertedAt,
      l.created_at AS createdAt
     FROM leads l
     LEFT JOIN employees e ON l.assigned_to = e.employee_id
     ${whereClause}
     ORDER BY l.created_at DESC, l.lead_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    leads: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function insertLead(organizationId, data, dbClient = pool) {
  const [result] = await dbClient.execute(
    `INSERT INTO leads
     (organization_id, lead_name, email, phone, company, city, source, status, assigned_to, estimated_value, next_followup_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      data.leadName.trim(),
      data.email.trim().toLowerCase(),
      data.phone ? data.phone.trim() : null,
      data.company ? data.company.trim() : null,
      data.city.trim(),
      data.source || 'website',
      data.status || 'new',
      data.assignedTo ? Number(data.assignedTo) : null,
      Number(data.estimatedValue || 0),
      data.nextFollowupAt || null
    ]
  );
  return result.insertId;
}

async function insertInteraction(organizationId, data, dbClient = pool) {
  const [result] = await dbClient.execute(
    `INSERT INTO customer_interactions
     (organization_id, customer_id, lead_id, employee_id, interaction_type, summary, next_followup_at, interaction_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      data.customerId ? Number(data.customerId) : null,
      data.leadId ? Number(data.leadId) : null,
      Number(data.employeeId),
      data.interactionType,
      data.summary.trim(),
      data.nextFollowupAt || null,
      data.interactionDate || new Date()
    ]
  );
  return result.insertId;
}

async function listInteractions(organizationId, { customerId, leadId, employeeId }) {
  const conditions = ['ci.organization_id = ?'];
  const params = [Number(organizationId)];

  if (customerId !== undefined) {
    conditions.push('ci.customer_id = ?');
    params.push(Number(customerId));
  }
  if (leadId !== undefined) {
    conditions.push('ci.lead_id = ?');
    params.push(Number(leadId));
  }
  if (employeeId !== undefined) {
    conditions.push('ci.employee_id = ?');
    params.push(Number(employeeId));
  }

  const [rows] = await pool.execute(
    `SELECT
      ci.interaction_id AS interactionId,
      ci.customer_id AS customerId,
      c.customer_name AS customerName,
      ci.lead_id AS leadId,
      l.lead_name AS leadName,
      ci.employee_id AS employeeId,
      e.employee_name AS employeeName,
      ci.interaction_type AS interactionType,
      ci.summary,
      ci.next_followup_at AS nextFollowupAt,
      ci.interaction_date AS interactionDate
     FROM customer_interactions ci
     LEFT JOIN customers c ON ci.customer_id = c.customer_id
     LEFT JOIN leads l ON ci.lead_id = l.lead_id
     INNER JOIN employees e ON ci.employee_id = e.employee_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ci.interaction_date DESC, ci.interaction_id DESC`,
    params
  );
  return rows;
}

async function getUpcomingFollowups(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      'lead' AS targetType,
      l.lead_id AS targetId,
      l.lead_name AS targetName,
      l.status,
      l.assigned_to AS employeeId,
      e.employee_name AS employeeName,
      l.next_followup_at AS nextFollowupAt
     FROM leads l
     LEFT JOIN employees e ON l.assigned_to = e.employee_id
     WHERE l.organization_id = ?
       AND l.next_followup_at IS NOT NULL
       AND l.status NOT IN ('converted', 'lost')

     UNION ALL

     SELECT
      'customer' AS targetType,
      ci.customer_id AS targetId,
      c.customer_name AS targetName,
      ci.interaction_type AS status,
      ci.employee_id AS employeeId,
      e.employee_name AS employeeName,
      ci.next_followup_at AS nextFollowupAt
     FROM customer_interactions ci
     INNER JOIN customers c ON ci.customer_id = c.customer_id
     INNER JOIN employees e ON ci.employee_id = e.employee_id
     WHERE ci.organization_id = ?
       AND ci.customer_id IS NOT NULL
       AND ci.next_followup_at IS NOT NULL

     ORDER BY nextFollowupAt ASC`,
    [Number(organizationId), Number(organizationId)]
  );
  return rows;
}

async function getCustomerSegmentation(organizationId) {
  const [rows] = await pool.execute(
    `WITH customer_metrics AS (
      SELECT
        c.customer_id AS customerId,
        c.customer_name AS customerName,
        c.city,
        c.segment AS declaredSegment,
        COUNT(o.order_id) AS orderCount,
        COALESCE(SUM(o.total_amount), 0) AS lifetimeValue,
        MAX(o.order_date) AS lastOrderDate
      FROM customers c
      LEFT JOIN orders o
        ON c.customer_id = o.customer_id
        AND o.organization_id = c.organization_id
        AND o.status <> 'cancelled'
        AND o.deleted_at IS NULL
      WHERE c.organization_id = ? AND c.deleted_at IS NULL
      GROUP BY c.customer_id, c.customer_name, c.city, c.segment
    )
    SELECT
      customerId,
      customerName,
      city,
      declaredSegment,
      orderCount,
      lifetimeValue,
      lastOrderDate,
      CASE
        WHEN lifetimeValue >= 150000 THEN 'VIP'
        WHEN lifetimeValue >= 75000 THEN 'High Value'
        WHEN orderCount >= 1 THEN 'Regular'
        ELSE 'Prospect'
      END AS valueTier
    FROM customer_metrics
    ORDER BY lifetimeValue DESC, customerId ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getHighValueCustomers(organizationId, { minSpend = 75000 } = {}) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.city,
      COUNT(o.order_id) AS orderCount,
      SUM(o.total_amount) AS lifetimeValue,
      ROUND(AVG(o.total_amount), 2) AS avgOrderValue
    FROM customers c
    INNER JOIN orders o ON c.customer_id = o.customer_id AND o.organization_id = c.organization_id
    WHERE c.organization_id = ?
      AND c.deleted_at IS NULL
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.email, c.city
    HAVING SUM(o.total_amount) >= ?
    ORDER BY lifetimeValue DESC`,
    [Number(organizationId), Number(minSpend)]
  );
  return rows;
}

async function getChurnAnalysis(organizationId, { inactiveDays = 60 } = {}) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.city,
      COUNT(o.order_id) AS historicalOrders,
      COALESCE(SUM(o.total_amount), 0) AS historicalSpend,
      MAX(o.order_date) AS lastOrderDate,
      DATEDIFF(NOW(), MAX(o.order_date)) AS daysSinceLastOrder,
      CASE
        WHEN COUNT(o.order_id) = 0 THEN 'Never Purchased'
        WHEN DATEDIFF(NOW(), MAX(o.order_date)) > ? THEN 'At Risk / Churned'
        ELSE 'Active'
      END AS churnStatus
    FROM customers c
    LEFT JOIN orders o
      ON c.customer_id = o.customer_id
      AND o.organization_id = c.organization_id
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    WHERE c.organization_id = ? AND c.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.city
    ORDER BY daysSinceLastOrder DESC`,
    [Number(inactiveDays), Number(organizationId)]
  );
  return rows;
}

async function getPurchaseFrequencyAnalysis(organizationId) {
  const [rows] = await pool.execute(
    `WITH ordered_gaps AS (
      SELECT
        o.customer_id,
        c.customer_name,
        o.order_id,
        o.order_date,
        o.total_amount,
        LAG(o.order_date) OVER (PARTITION BY o.customer_id ORDER BY o.order_date ASC) AS prev_order_date,
        DATEDIFF(
          o.order_date,
          LAG(o.order_date) OVER (PARTITION BY o.customer_id ORDER BY o.order_date ASC)
        ) AS days_since_prev_order
      FROM orders o
      INNER JOIN customers c ON o.customer_id = c.customer_id
      WHERE o.organization_id = ? AND o.status <> 'cancelled' AND o.deleted_at IS NULL
    )
    SELECT
      customer_id AS customerId,
      customer_name AS customerName,
      COUNT(order_id) AS totalOrders,
      ROUND(AVG(days_since_prev_order), 1) AS avgDaysBetweenOrders,
      MAX(days_since_prev_order) AS longestGapDays,
      SUM(total_amount) AS lifetimeValue
    FROM ordered_gaps
    GROUP BY customer_id, customer_name
    ORDER BY totalOrders DESC, avgDaysBetweenOrders ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getAcquisitionReport(organizationId) {
  const [monthlyCustomers] = await pool.execute(
    `SELECT
      DATE_FORMAT(created_at, '%Y-%m') AS month,
      COUNT(*) AS newCustomers
    FROM customers
    WHERE organization_id = ? AND deleted_at IS NULL
    GROUP BY DATE_FORMAT(created_at, '%Y-%m')
    ORDER BY month ASC`,
    [Number(organizationId)]
  );

  const [[leadFunnel]] = await pool.execute(
    `SELECT
      COUNT(*) AS totalLeads,
      SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS convertedLeads,
      SUM(CASE WHEN status = 'lost' THEN 1 ELSE 0 END) AS lostLeads,
      ROUND(SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0), 2) AS conversionRatePct
    FROM leads
    WHERE organization_id = ?`,
    [Number(organizationId)]
  );

  const [bySource] = await pool.execute(
    `SELECT
      source,
      COUNT(*) AS leadCount,
      SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS convertedCount,
      COALESCE(SUM(estimated_value), 0) AS totalPipelineValue
    FROM leads
    WHERE organization_id = ?
    GROUP BY source
    ORDER BY leadCount DESC`,
    [Number(organizationId)]
  );

  return { monthlyCustomers, leadFunnel, bySource };
}

module.exports = {
  findLeadById,
  listLeads,
  insertLead,
  insertInteraction,
  listInteractions,
  getUpcomingFollowups,
  getCustomerSegmentation,
  getHighValueCustomers,
  getChurnAnalysis,
  getPurchaseFrequencyAnalysis,
  getAcquisitionReport
};
