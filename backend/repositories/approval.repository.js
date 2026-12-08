const { pool } = require('../config/db');

/**
 * Repository for Module 8 (Approval Workflows, Multi-Level Requests, Delegation, Escalation & History).
 */
async function listWorkflows(organizationId, { entityType } = {}) {
  const conditions = ['organization_id = ?'];
  const params = [Number(organizationId)];

  if (entityType) {
    conditions.push('entity_type = ?');
    params.push(entityType);
  }

  const [rows] = await pool.execute(
    `SELECT
      workflow_id AS workflowId,
      organization_id AS organizationId,
      workflow_name AS workflowName,
      entity_type AS entityType,
      min_amount AS minAmount,
      required_levels AS requiredLevels,
      sla_hours AS slaHours,
      is_active AS isActive,
      created_at AS createdAt
     FROM approval_workflows
     WHERE ${conditions.join(' AND ')}
     ORDER BY entity_type ASC, min_amount ASC`,
    params
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function findRequestById(organizationId, requestId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      ar.request_id AS requestId,
      ar.organization_id AS organizationId,
      ar.workflow_id AS workflowId,
      aw.workflow_name AS workflowName,
      ar.entity_type AS entityType,
      ar.entity_id AS entityId,
      ar.requested_by AS requestedBy,
      req_u.username AS requestedByUsername,
      ar.current_level AS currentLevel,
      ar.required_levels AS requiredLevels,
      ar.amount,
      ar.status,
      ar.delegated_to AS delegatedTo,
      del_u.username AS delegatedToUsername,
      ar.due_at AS dueAt,
      ar.reason,
      ar.created_at AS createdAt,
      ar.updated_at AS updatedAt
     FROM approval_requests ar
     INNER JOIN approval_workflows aw ON ar.workflow_id = aw.workflow_id
     INNER JOIN users req_u ON ar.requested_by = req_u.user_id
     LEFT JOIN users del_u ON ar.delegated_to = del_u.user_id
     WHERE ar.request_id = ? AND ar.organization_id = ?`,
    [Number(requestId), Number(organizationId)]
  );
  if (rows.length === 0) return null;

  const [actions] = await dbClient.execute(
    `SELECT
      aa.action_id AS actionId,
      aa.level_number AS levelNumber,
      aa.actor_user_id AS actorUserId,
      u.username AS actorUsername,
      aa.action,
      aa.comment,
      aa.created_at AS createdAt
     FROM approval_actions aa
     LEFT JOIN users u ON aa.actor_user_id = u.user_id
     WHERE aa.request_id = ? AND aa.organization_id = ?
     ORDER BY aa.created_at ASC, aa.action_id ASC`,
    [Number(requestId), Number(organizationId)]
  );

  return { ...rows[0], actions };
}

async function listRequests(organizationId, { status, entityType, delegatedTo } = {}) {
  const conditions = ['ar.organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('ar.status = ?');
    params.push(status);
  }
  if (entityType) {
    conditions.push('ar.entity_type = ?');
    params.push(entityType);
  }
  if (delegatedTo !== undefined) {
    conditions.push('ar.delegated_to = ?');
    params.push(Number(delegatedTo));
  }

  const [rows] = await pool.execute(
    `SELECT
      ar.request_id AS requestId,
      aw.workflow_name AS workflowName,
      ar.entity_type AS entityType,
      ar.entity_id AS entityId,
      req_u.username AS requestedByUsername,
      ar.current_level AS currentLevel,
      ar.required_levels AS requiredLevels,
      ar.amount,
      ar.status,
      del_u.username AS delegatedToUsername,
      ar.due_at AS dueAt,
      (ar.status = 'pending' AND ar.due_at < NOW()) AS isOverdue,
      ar.reason,
      ar.created_at AS createdAt
     FROM approval_requests ar
     INNER JOIN approval_workflows aw ON ar.workflow_id = aw.workflow_id
     INNER JOIN users req_u ON ar.requested_by = req_u.user_id
     LEFT JOIN users del_u ON ar.delegated_to = del_u.user_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ar.created_at DESC, ar.request_id DESC`,
    params
  );
  return rows.map((r) => ({ ...r, isOverdue: Boolean(r.isOverdue) }));
}

async function getPendingDashboard(organizationId) {
  const [summaryByEntity] = await pool.execute(
    `SELECT
      entity_type AS entityType,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pendingCount,
      COUNT(CASE WHEN status = 'escalated' THEN 1 END) AS escalatedCount,
      COUNT(CASE WHEN status = 'pending' AND due_at < NOW() THEN 1 END) AS overdueCount,
      COUNT(CASE WHEN status = 'approved' THEN 1 END) AS approvedCount,
      COUNT(CASE WHEN status = 'rejected' THEN 1 END) AS rejectedCount
     FROM approval_requests
     WHERE organization_id = ?
     GROUP BY entity_type
     ORDER BY pendingCount DESC`,
    [Number(organizationId)]
  );

  const [actionable] = await pool.execute(
    `SELECT
      ar.request_id AS requestId,
      aw.workflow_name AS workflowName,
      ar.entity_type AS entityType,
      ar.entity_id AS entityId,
      ar.current_level AS currentLevel,
      ar.required_levels AS requiredLevels,
      ar.amount,
      ar.status,
      ar.due_at AS dueAt,
      (ar.due_at < NOW()) AS isOverdue,
      del_u.username AS delegatedToUsername,
      ar.reason
     FROM approval_requests ar
     INNER JOIN approval_workflows aw ON ar.workflow_id = aw.workflow_id
     LEFT JOIN users del_u ON ar.delegated_to = del_u.user_id
     WHERE ar.organization_id = ? AND ar.status IN ('pending', 'escalated')
     ORDER BY ar.due_at ASC`,
    [Number(organizationId)]
  );

  return {
    summaryByEntity,
    actionableRequests: actionable.map((r) => ({ ...r, isOverdue: Boolean(r.isOverdue) }))
  };
}

module.exports = {
  listWorkflows,
  findRequestById,
  listRequests,
  getPendingDashboard
};
