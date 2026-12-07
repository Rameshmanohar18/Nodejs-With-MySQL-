const express = require('express');
const targetController = require('../controllers/target.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { targetValidation } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/', authenticate, targetController.getTargetsVsActual);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  targetValidation,
  targetController.upsertTarget
);

module.exports = router;
