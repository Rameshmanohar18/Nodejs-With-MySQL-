const express = require('express');
const departmentController = require('../controllers/department.controller');
const {
  validateIdParam,
  validateDepartmentBody
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/empty', departmentController.getEmptyDepartments);
router.get('/', departmentController.getDepartments);
router.post('/', validateDepartmentBody, departmentController.createDepartment);
router.get('/:id', validateIdParam('id'), departmentController.getDepartmentById);

module.exports = router;
