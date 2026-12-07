const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const crmRepo = require('../repositories/crm.repository');
const customerService = require('./customer.service');
const { logAudit } = require('./audit.service');

async function assertEmployeeInOrg(organizationId, employeeId, dbClient = pool) {
  if (employeeId === null || employeeId === undefined) return;
  const [rows] = await dbClient.execute(
    'SELECT employee_id FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
    [Number(employeeId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(400, `Employee ${employeeId} does not exist in your organization.`);
  }
}

async function createLead(organizationId, payload, actorUserId = null, ipAddress = null) {
  await assertEmployeeInOrg(organizationId, payload.assignedTo);
  const leadId = await crmRepo.insertLead(organizationId, payload);

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'lead',
    entityId: leadId,
    details: { leadName: payload.leadName, source: payload.source || 'website' },
    ipAddress
  });

  return crmRepo.findLeadById(organizationId, leadId);
}

async function getLeads(organizationId, filters) {
  return crmRepo.listLeads(organizationId, filters);
}

async function getLeadById(organizationId, leadId) {
  const lead = await crmRepo.findLeadById(organizationId, leadId);
  if (!lead) {
    throw new AppError(404, `Lead with id ${leadId} not found.`);
  }
  return lead;
}

async function assignLead(organizationId, leadId, employeeId, actorUserId = null, ipAddress = null) {
  await getLeadById(organizationId, leadId);
  await assertEmployeeInOrg(organizationId, employeeId);

  await pool.execute(
    'UPDATE leads SET assigned_to = ? WHERE lead_id = ? AND organization_id = ?',
    [Number(employeeId), Number(leadId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'ASSIGN_LEAD',
    entityType: 'lead',
    entityId: leadId,
    details: { assignedTo: Number(employeeId) },
    ipAddress
  });

  return crmRepo.findLeadById(organizationId, leadId);
}

async function updateLeadStatus(organizationId, leadId, status, actorUserId = null, ipAddress = null) {
  const existing = await getLeadById(organizationId, leadId);
  if (existing.status === 'converted' && status !== 'converted') {
    throw new AppError(409, 'Converted leads cannot be moved back to an earlier stage.');
  }

  await pool.execute(
    'UPDATE leads SET status = ? WHERE lead_id = ? AND organization_id = ?',
    [status, Number(leadId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'lead',
    entityId: leadId,
    details: { previousStatus: existing.status, newStatus: status },
    ipAddress
  });

  return crmRepo.findLeadById(organizationId, leadId);
}

async function scheduleLeadFollowup(
  organizationId,
  leadId,
  nextFollowupAt,
  actorUserId = null,
  ipAddress = null
) {
  await getLeadById(organizationId, leadId);
  await pool.execute(
    'UPDATE leads SET next_followup_at = ? WHERE lead_id = ? AND organization_id = ?',
    [nextFollowupAt, Number(leadId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'SCHEDULE_FOLLOWUP',
    entityType: 'lead',
    entityId: leadId,
    details: { nextFollowupAt },
    ipAddress
  });

  return crmRepo.findLeadById(organizationId, leadId);
}

/**
 * Converts a qualified lead into a customer inside an atomic transaction.
 */
async function convertLeadToCustomer(
  organizationId,
  leadId,
  { segment = 'standard', customerName = null },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [leadRows] = await connection.execute(
      'SELECT * FROM leads WHERE lead_id = ? AND organization_id = ? FOR UPDATE',
      [Number(leadId), Number(organizationId)]
    );
    if (leadRows.length === 0) {
      throw new AppError(404, `Lead with id ${leadId} not found.`);
    }

    const lead = leadRows[0];
    if (lead.status === 'converted') {
      throw new AppError(
        409,
        `Lead ${leadId} is already converted to customer ${lead.converted_customer_id}.`
      );
    }
    if (lead.status === 'lost') {
      throw new AppError(409, 'Lost leads cannot be converted directly.');
    }

    const finalName = customerName ? customerName.trim() : lead.company || lead.lead_name;
    const [custResult] = await connection.execute(
      `INSERT INTO customers (organization_id, customer_name, email, phone, city, segment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(organizationId), finalName, lead.email, lead.phone, lead.city, segment]
    );
    const customerId = custResult.insertId;

    await connection.execute(
      `UPDATE leads
       SET status = 'converted', converted_customer_id = ?, converted_at = NOW(), next_followup_at = NULL
       WHERE lead_id = ? AND organization_id = ?`,
      [customerId, Number(leadId), Number(organizationId)]
    );

    if (lead.assigned_to) {
      await crmRepo.insertInteraction(
        organizationId,
        {
          customerId,
          leadId: Number(leadId),
          employeeId: lead.assigned_to,
          interactionType: 'follow_up',
          summary: `Lead "${lead.lead_name}" converted to customer "${finalName}"`
        },
        connection
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'LEAD_CONVERTED',
        entityType: 'lead',
        entityId: leadId,
        details: { customerId, customerName: finalName },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return {
      lead: await crmRepo.findLeadById(organizationId, leadId),
      customer: await customerService.getCustomerById(organizationId, customerId)
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function recordInteraction(organizationId, payload, actorUserId = null, ipAddress = null) {
  await assertEmployeeInOrg(organizationId, payload.employeeId);

  if (payload.customerId) {
    await customerService.getCustomerById(organizationId, payload.customerId);
  }
  if (payload.leadId) {
    await getLeadById(organizationId, payload.leadId);
  }

  const interactionId = await crmRepo.insertInteraction(organizationId, payload);

  if (payload.leadId && payload.nextFollowupAt) {
    await pool.execute(
      'UPDATE leads SET next_followup_at = ? WHERE lead_id = ? AND organization_id = ?',
      [payload.nextFollowupAt, Number(payload.leadId), Number(organizationId)]
    );
  }

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'customer_interaction',
    entityId: interactionId,
    details: { customerId: payload.customerId, leadId: payload.leadId, type: payload.interactionType },
    ipAddress
  });

  const rows = await crmRepo.listInteractions(organizationId, {
    customerId: payload.customerId,
    leadId: payload.leadId
  });
  return rows.find((r) => r.interactionId === interactionId) || rows[0];
}

async function getInteractions(organizationId, filters) {
  return crmRepo.listInteractions(organizationId, filters);
}

async function getUpcomingFollowups(organizationId) {
  return crmRepo.getUpcomingFollowups(organizationId);
}

async function getSegmentation(organizationId) {
  return crmRepo.getCustomerSegmentation(organizationId);
}

async function getHighValueCustomers(organizationId, { minSpend }) {
  return crmRepo.getHighValueCustomers(organizationId, { minSpend });
}

async function getChurnAnalysis(organizationId, { inactiveDays }) {
  return crmRepo.getChurnAnalysis(organizationId, { inactiveDays });
}

async function getPurchaseFrequency(organizationId) {
  return crmRepo.getPurchaseFrequencyAnalysis(organizationId);
}

async function getAcquisitionReport(organizationId) {
  return crmRepo.getAcquisitionReport(organizationId);
}

module.exports = {
  createLead,
  getLeads,
  getLeadById,
  assignLead,
  updateLeadStatus,
  scheduleLeadFollowup,
  convertLeadToCustomer,
  recordInteraction,
  getInteractions,
  getUpcomingFollowups,
  getSegmentation,
  getHighValueCustomers,
  getChurnAnalysis,
  getPurchaseFrequency,
  getAcquisitionReport
};
