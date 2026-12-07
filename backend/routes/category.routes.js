const express = require('express');
const categoryController = require('../controllers/category.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { categoryValidation } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/', authenticate, categoryController.getCategories);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  categoryValidation,
  categoryController.createCategory
);

module.exports = router;
