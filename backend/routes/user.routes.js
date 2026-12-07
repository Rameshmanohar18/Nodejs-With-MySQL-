const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validateIdParam } = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', authController.getUsers);
router.patch('/:id/status', validateIdParam('id'), authController.updateUserStatus);
router.patch('/:id/role', validateIdParam('id'), authController.updateUserRole);

module.exports = router;
