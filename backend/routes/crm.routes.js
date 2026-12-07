const express = require('express');
const crmController = require('../controllers/crm.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  leadValidation,
  interactionValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Leads
router.get('/leads', crmController.getLeads);
router.post(
  '/leads',
  authorize('admin', 'manager', 'sales'),
  leadValidation,
  crmController.createLead
);
router.get('/leads/:id', validateIdParam('id'), crmController.getLeadById);
router.patch(
  '/leads/:id/assign',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  crmController.assignLead
);
router.patch(
  '/leads/:id/status',
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  crmController.updateLeadStatus
);
router.patch(
  '/leads/:id/follow-up',
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  crmController.scheduleLeadFollowup
);
router.post(
  '/leads/:id/convert',
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  crmController.convertLeadToCustomer
);

// Interactions & follow-ups
router.get('/interactions', crmController.getInteractions);
router.post(
  '/interactions',
  authorize('admin', 'manager', 'sales'),
  interactionValidation,
  crmController.recordInteraction
);
router.get('/follow-ups', crmController.getUpcomingFollowups);

// CRM Analytics
router.get(
  '/analytics/segmentation',
  authorize('admin', 'manager', 'analyst'),
  crmController.getSegmentation
);
router.get(
  '/analytics/high-value',
  authorize('admin', 'manager', 'analyst'),
  crmController.getHighValueCustomers
);
router.get(
  '/analytics/churn',
  authorize('admin', 'manager', 'analyst'),
  crmController.getChurnAnalysis
);
router.get(
  '/analytics/purchase-frequency',
  authorize('admin', 'manager', 'analyst'),
  crmController.getPurchaseFrequency
);
router.get(
  '/analytics/clv',
  authorize('admin', 'manager', 'analyst'),
  crmController.getCustomerLifetimeValue
);
router.get(
  '/analytics/acquisition',
  authorize('admin', 'manager', 'analyst'),
  crmController.getAcquisitionReport
);

module.exports = router;
