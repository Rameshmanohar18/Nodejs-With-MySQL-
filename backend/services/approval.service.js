const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const approvalRepo = require('../repositories/approval.repository');
const { logAudit } = require('./audit.service');

async function createWorkflow(
  organizationId,
  { workflowName, entityType, minAmount = 0, requiredLevels = 1, slaHours = 24 },
  actorUserId = null,
  ipAddress = null
) {
  const [result] = await pool.execute(
    `INSERT INTO approval_workflows (organization_id, workflow_name, entity_type, min_amount, required_levels, sla_hours, is_active)
     VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
    [
      Number(organizationId),
      workflowName.trim(),
      entityType,
      Number(minAmount),
      Number(requiredLevels),
      Number(slaHours)
    ]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'approval_workflow',
    entityId: result.insertId,
    details: { workflowName, entityType, requiredLevels, slaHours },
    ipAddress
  });

  const rows = await approvalRepo.listWorkflows(organizationId, { entityType });
  return rows.find((w) => w.workflowId === result.insertId);
}

async function getWorkflows(organizationId, filters) {
  return approvalRepo.listWorkflows(organizationId, filters);
}

/**
 * Submits a new approval request matching the organization's workflow policy.
 */
async function submitApprovalRequest(
  organizationId,
  { entityType, entityId, amount = 0, reason = null },
  actorUserId,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [dupPending] = await connection.execute(
      `SELECT request_id FROM approval_requests
       WHERE organization_id = ? AND entity_type = ? AND entity_id = ? AND status IN ('pending', 'escalated')`,
      [Number(organizationId), entityType, Number(entityId)]
    );
    if (dupPending.length > 0) {
      throw new AppError(
        409,
        `An active approval request (#${dupPending[0].request_id}) already exists for ${entityType} ${entityId}.`
      );
    }

    const [wfRows] = await connection.execute(
      `SELECT workflow_id, required_levels, sla_hours
       FROM approval_workflows
       WHERE organization_id = ? AND entity_type = ? AND is_active = TRUE AND min_amount <= ?
       ORDER BY min_amount DESC, workflow_id DESC
       LIMIT 1`,
      [Number(organizationId), entityType, Number(amount)]
    );
    if (wfRows.length === 0) {
      throw new AppError(
        404,
        `No active approval workflow configured for entity "${entityType}" with amount ${amount}.`
      );
    }
    const wf = wfRows[0];
    const dueAt = new Date(Date.now() + Number(wf.sla_hours) * 3600 * 1000);

    const [reqRes] = await connection.execute(
      `INSERT INTO approval_requests
       (organization_id, workflow_id, entity_type, entity_id, requested_by, current_level, required_levels, amount, status, due_at, reason)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, 'pending', ?, ?)`,
      [
        Number(organizationId),
        wf.workflow_id,
        entityType,
        Number(entityId),
        Number(actorUserId),
        wf.required_levels,
        Number(amount),
        dueAt,
        reason
      ]
    );
    const requestId = reqRes.insertId;

    await connection.execute(
      `INSERT INTO approval_actions (organization_id, request_id, level_number, actor_user_id, action, comment)
       VALUES (?, ?, 1, ?, 'SUBMITTED', ?)`,
      [Number(organizationId), requestId, Number(actorUserId), reason || 'Submitted for approval']
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'APPROVAL_SUBMITTED',
        entityType: 'approval_request',
        entityId: requestId,
        details: { targetEntityType: entityType, targetEntityId: entityId, requiredLevels: wf.required_levels },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return approvalRepo.findRequestById(organizationId, requestId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Synchronizes underlying entity status once a multi-level approval completes or rejects.
 */
async function syncApprovedEntity(organizationId, request, finalDecision, actorUserId, connection) {
  if (request.entity_type === 'discount') {
    await connection.execute(
      `UPDATE quotations SET discount_status = ?, approved_by = ?
       WHERE quotation_id = ? AND organization_id = ?`,
      [
        finalDecision === 'APPROVED' ? 'approved' : 'rejected',
        Number(actorUserId),
        request.entity_id,
        Number(organizationId)
      ]
    );
  } else if (request.entity_type === 'purchase_order') {
    await connection.execute(
      `UPDATE purchase_orders SET approval_status = ?, status = ?
       WHERE purchase_order_id = ? AND organization_id = ?`,
      [
        finalDecision === 'APPROVED' ? 'approved' : 'rejected',
        finalDecision === 'APPROVED' ? 'approved' : 'cancelled',
        request.entity_id,
        Number(organizationId)
      ]
    );
  }
}

/**
 * Processes an approval or rejection at the current workflow level inside a transaction.
 */
async function actOnApprovalRequest(
  organizationId,
  requestId,
  { decision, comment = null },
  actorUserId,
  ipAddress = null
) {
  if (decision === 'REJECTED' && (!comment || !comment.trim())) {
    throw new AppError(400, 'A rejection reason (comment) is required when rejecting.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT * FROM approval_requests
       WHERE request_id = ? AND organization_id = ?
       FOR UPDATE`,
      [Number(requestId), Number(organizationId)]
    );
    if (rows.length === 0) {
      throw new AppError(404, `Approval request ${requestId} not found.`);
    }

    const reqRow = rows[0];
    if (!['pending', 'escalated'].includes(reqRow.status)) {
      throw new AppError(
        409,
        `Approval request ${requestId} is already "${reqRow.status}" and cannot be acted upon.`
      );
    }

    const actingLevel = reqRow.current_level;
    let newStatus = reqRow.status;
    let nextLevel = reqRow.current_level;

    if (decision === 'REJECTED') {
      newStatus = 'rejected';
      await syncApprovedEntity(organizationId, reqRow, 'REJECTED', actorUserId, connection);
    } else if (reqRow.current_level < reqRow.required_levels) {
      nextLevel = reqRow.current_level + 1;
      newStatus = 'pending';
    } else {
      newStatus = 'approved';
      await syncApprovedEntity(organizationId, reqRow, 'APPROVED', actorUserId, connection);
    }

    await connection.execute(
      `UPDATE approval_requests SET status = ?, current_level = ? WHERE request_id = ?`,
      [newStatus, nextLevel, Number(requestId)]
    );

    await connection.execute(
      `INSERT INTO approval_actions (organization_id, request_id, level_number, actor_user_id, action, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(organizationId), Number(requestId), actingLevel, Number(actorUserId), decision, comment]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: `APPROVAL_${decision}`,
        entityType: 'approval_request',
        entityId: requestId,
        details: { level: actingLevel, newStatus, nextLevel, comment },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return approvalRepo.findRequestById(organizationId, requestId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Delegates a pending approval request to another active user inside the same organization.
 */
async function delegateRequest(
  organizationId,
  requestId,
  { delegatedToUserId, comment = null },
  actorUserId,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT * FROM approval_requests WHERE request_id = ? AND organization_id = ? FOR UPDATE',
      [Number(requestId), Number(organizationId)]
    );
    if (rows.length === 0) {
      throw new AppError(404, `Approval request ${requestId} not found.`);
    }
    const reqRow = rows[0];
    if (!['pending', 'escalated'].includes(reqRow.status)) {
      throw new AppError(409, `Cannot delegate request with status "${reqRow.status}".`);
    }

    const [targetUsers] = await connection.execute(
      'SELECT user_id, username FROM users WHERE user_id = ? AND organization_id = ? AND is_active = TRUE',
      [Number(delegatedToUserId), Number(organizationId)]
    );
    if (targetUsers.length === 0) {
      throw new AppError(404, `Active user ${delegatedToUserId} not found in your organization.`);
    }

    await connection.execute(
      'UPDATE approval_requests SET delegated_to = ? WHERE request_id = ?',
      [Number(delegatedToUserId), Number(requestId)]
    );

    await connection.execute(
      `INSERT INTO approval_actions (organization_id, request_id, level_number, actor_user_id, action, comment)
       VALUES (?, ?, ?, ?, 'DELEGATED', ?)`,
      [
        Number(organizationId),
        Number(requestId),
        reqRow.current_level,
        Number(actorUserId),
        comment || `Delegated to ${targetUsers[0].username}`
      ]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'APPROVAL_DELEGATED',
        entityType: 'approval_request',
        entityId: requestId,
        details: { delegatedToUserId, comment },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return approvalRepo.findRequestById(organizationId, requestId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Escalates all overdue pending approval requests (due_at < NOW()) in the organization.
 */
async function escalateOverdueRequests(organizationId, actorUserId = null, ipAddress = null) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [overdue] = await connection.execute(
      `SELECT request_id, current_level
       FROM approval_requests
       WHERE organization_id = ? AND status = 'pending' AND due_at < NOW()
       FOR UPDATE`,
      [Number(organizationId)]
    );

    if (overdue.length > 0) {
      const ids = overdue.map((r) => r.request_id);
      await connection.query(
        "UPDATE approval_requests SET status = 'escalated' WHERE request_id IN (?)",
        [ids]
      );

      for (const reqRow of overdue) {
        await connection.execute(
          `INSERT INTO approval_actions (organization_id, request_id, level_number, actor_user_id, action, comment)
           VALUES (?, ?, ?, ?, 'ESCALATED', 'Automatically escalated due to overdue SLA')`,
          [Number(organizationId), reqRow.request_id, reqRow.current_level, actorUserId]
        );
      }

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'APPROVAL_ESCALATED',
          entityType: 'approval_request',
          entityId: ids.join(','),
          details: { escalatedCount: ids.length, requestIds: ids },
          ipAddress
        },
        connection
      );
    }

    await connection.commit();
    return {
      escalatedCount: overdue.length,
      escalatedRequestIds: overdue.map((r) => r.request_id)
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getRequests(organizationId, filters) {
  return approvalRepo.listRequests(organizationId, filters);
}

async function getRequestById(organizationId, requestId) {
  const reqObj = await approvalRepo.findRequestById(organizationId, requestId);
  if (!reqObj) {
    throw new AppError(404, `Approval request ${requestId} not found.`);
  }
  return reqObj;
}

async function getDashboard(organizationId) {
  return approvalRepo.getPendingDashboard(organizationId);
}

module.exports = {
  createWorkflow,
  getWorkflows,
  submitApprovalRequest,
  actOnApprovalRequest,
  delegateRequest,
  escalateOverdueRequests,
  getRequests,
  getRequestById,
  getDashboard
};
