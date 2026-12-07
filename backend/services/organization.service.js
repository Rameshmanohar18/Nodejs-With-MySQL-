const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const organizationRepo = require('../repositories/organization.repository');
const { signToken, getUserById } = require('./auth.service');
const { logAudit } = require('./audit.service');

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

/**
 * Registers a new tenant organization and creates its initial admin user atomically.
 */
async function registerOrganization(payload, ipAddress = null) {
  const {
    organizationName,
    slug,
    email,
    plan = 'standard',
    adminUsername,
    adminEmail,
    adminPassword
  } = payload;

  const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
  const connection = await pool.getConnection();

  let organizationId;
  let adminUserId;

  try {
    await connection.beginTransaction();

    organizationId = await organizationRepo.createOrganizationRecord(
      { organizationName, slug, email, plan },
      connection
    );

    adminUserId = await organizationRepo.createAdminUser(
      {
        organizationId,
        username: adminUsername,
        email: adminEmail,
        passwordHash
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: adminUserId,
        action: 'ORG_REGISTER',
        entityType: 'organization',
        entityId: organizationId,
        details: { organizationName, slug, adminUsername },
        ipAddress
      },
      connection
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  const organization = await organizationRepo.findById(organizationId);
  const adminUser = await getUserById(adminUserId, organizationId);
  const token = signToken(adminUser);

  return { organization, adminUser, token };
}

async function getOrganization(organizationId) {
  const org = await organizationRepo.findById(organizationId);
  if (!org) {
    throw new AppError(404, `Organization with id ${organizationId} not found.`);
  }
  return org;
}

async function getOrganizationUsage(organizationId) {
  const usage = await organizationRepo.getUsageMetrics(organizationId);
  if (!usage) {
    throw new AppError(404, `Organization with id ${organizationId} not found.`);
  }
  return usage;
}

async function getOrganizationReport(organizationId) {
  await getOrganization(organizationId);
  return organizationRepo.getOrganizationReport(organizationId);
}

async function updateOrganizationStatus(organizationId, status, actorUserId, ipAddress = null) {
  await getOrganization(organizationId);
  const updated = await organizationRepo.updateStatus(organizationId, status);

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'organization',
    entityId: organizationId,
    details: { status },
    ipAddress
  });

  return updated;
}

module.exports = {
  registerOrganization,
  getOrganization,
  getOrganizationUsage,
  getOrganizationReport,
  updateOrganizationStatus
};
