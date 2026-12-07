const express = require('express');
const departmentController = require('../controllers/department.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  departmentValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/empty', authenticate, departmentController.getEmptyDepartments);
router.get('/', authenticate, departmentController.getDepartments);
router.post(
  '/',
  authenticate,
  authorize('admin'),
  departmentValidation,
  departmentController.createDepartment
);
router.get('/:id', authenticate, validateIdParam('id'), departmentController.getDepartmentById);

module.exports = router;
