const express = require('express');
const approvalController = require('../controllers/approval.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  approvalWorkflowValidation,
  approvalRequestValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Dashboard & escalation
router.get(
  '/dashboard',
  authorize('admin', 'manager'),
  approvalController.getDashboard
);
router.post(
  '/escalate-overdue',
  authorize('admin', 'manager'),
  approvalController.escalateOverdue
);

// Workflows
router.get('/workflows', approvalController.getWorkflows);
router.post(
  '/workflows',
  authorize('admin'),
  approvalWorkflowValidation,
  approvalController.createWorkflow
);

// Requests, multi-level actions & delegation
router.get('/requests', approvalController.getRequests);
router.post(
  '/requests',
  approvalRequestValidation,
  approvalController.submitRequest
);
router.get('/requests/:id', validateIdParam('id'), approvalController.getRequestById);
router.post(
  '/requests/:id/act',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  approvalController.actOnRequest
);
router.post(
  '/requests/:id/delegate',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  approvalController.delegateRequest
);

module.exports = router;
