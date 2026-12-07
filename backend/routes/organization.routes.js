const express = require('express');
const organizationController = require('../controllers/organization.controller');
const {
  authenticate,
  authorize,
  ensureSameOrganization
} = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  organizationRegisterValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

// Public onboarding endpoint: creates organization + initial admin user
router.post('/register', organizationRegisterValidation, organizationController.registerOrganization);

// Authenticated caller's own organization
router.get('/me', authenticate, organizationController.getMyOrganization);

// Strictly tenant-isolated organization endpoints
router.get(
  '/:id',
  authenticate,
  validateIdParam('id'),
  ensureSameOrganization('id'),
  organizationController.getOrganizationById
);
router.get(
  '/:id/usage',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  validateIdParam('id'),
  ensureSameOrganization('id'),
  organizationController.getOrganizationUsage
);
router.get(
  '/:id/report',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  validateIdParam('id'),
  ensureSameOrganization('id'),
  organizationController.getOrganizationReport
);
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  ensureSameOrganization('id'),
  organizationController.updateOrganizationStatus
);

module.exports = router;
