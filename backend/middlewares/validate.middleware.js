const { validationResult, body } = require('express-validator');
const AppError = require('../utils/AppError');

const EMPLOYEE_STATUSES = ['active', 'inactive', 'on_leave'];
const ORDER_STATUSES = ['pending', 'processing', 'completed', 'cancelled'];
const PAYMENT_METHODS = ['card', 'upi', 'bank_transfer', 'cash'];
const PAYMENT_STATUSES = ['pending', 'success', 'failed', 'refunded'];

function isPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

/**
 * Collects express-validator results and throws a unified 400 AppError.
 */
function handleValidationErrors(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const details = result.array().map((err) => `${err.path}: ${err.msg}`);
    return next(new AppError(400, 'Validation failed.', details));
  }
  return next();
}

/**
 * Validates that a route parameter (default :id) is a positive integer.
 */
function validateIdParam(paramName = 'id') {
  return (req, _res, next) => {
    if (!isPositiveInt(req.params[paramName])) {
      return next(new AppError(400, `Invalid ${paramName}: must be a positive integer.`));
    }
    req.params[paramName] = Number(req.params[paramName]);
    return next();
  };
}

/**
 * Normalizes pagination query parameters (page, limit) with safe bounds.
 */
function parsePagination(query, defaultLimit = 20, maxLimit = 100) {
  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : defaultLimit;

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, 'Query param "page" must be a positive integer.');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw new AppError(400, `Query param "limit" must be an integer between 1 and ${maxLimit}.`);
  }

  return { page, limit, offset: (page - 1) * limit };
}

const registerValidation = [
  body('username').trim().isLength({ min: 3, max: 60 }).withMessage('must be 3-60 characters'),
  body('email').trim().isEmail().withMessage('must be a valid email address'),
  body('password').isString().isLength({ min: 6 }).withMessage('must be at least 6 characters'),
  body('roleName')
    .optional()
    .isIn(['sales', 'analyst'])
    .withMessage('self-registration roleName must be sales or analyst'),
  body('employeeId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('must be a positive integer'),
  handleValidationErrors
];

const loginValidation = [
  body('password').notEmpty().withMessage('password is required'),
  body().custom((value) => {
    if (!value || (!value.email && !value.username)) {
      throw new Error('Either email or username is required');
    }
    return true;
  }),
  handleValidationErrors
];

const employeeValidation = (isUpdate = false) => [
  body('employeeName')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('employeeName must be a non-empty string'),
  body('email')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .isEmail()
    .withMessage('email must be a valid email address'),
  body('salary')
    [isUpdate ? 'optional' : 'exists']()
    .isFloat({ gt: 0 })
    .withMessage('salary must be a positive number'),
  body('departmentId')
    [isUpdate ? 'optional' : 'exists']()
    .isInt({ min: 1 })
    .withMessage('departmentId must be a positive integer'),
  body('managerId')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('managerId must be a positive integer or null'),
  body('joiningDate')
    [isUpdate ? 'optional' : 'exists']()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('joiningDate must be in YYYY-MM-DD format'),
  body('status')
    .optional()
    .isIn(EMPLOYEE_STATUSES)
    .withMessage(`status must be one of: ${EMPLOYEE_STATUSES.join(', ')}`),
  body().custom((value) => {
    if (isUpdate && (!value || Object.keys(value).length === 0)) {
      throw new Error('Request body must contain at least one updatable field');
    }
    return true;
  }),
  handleValidationErrors
];

const departmentValidation = [
  body('departmentName').trim().notEmpty().withMessage('departmentName is required'),
  body('location').trim().notEmpty().withMessage('location is required'),
  handleValidationErrors
];

const customerValidation = (isUpdate = false) => [
  body('customerName')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('customerName is required'),
  body('email')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .isEmail()
    .withMessage('email must be valid'),
  body('phone').optional({ values: 'null' }).trim().isLength({ min: 6, max: 25 }),
  body('city')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('city is required'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  body().custom((value) => {
    if (isUpdate && (!value || Object.keys(value).length === 0)) {
      throw new Error('Request body must contain at least one updatable field');
    }
    return true;
  }),
  handleValidationErrors
];

const categoryValidation = [
  body('categoryName').trim().notEmpty().withMessage('categoryName is required'),
  body('description').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const productValidation = (isUpdate = false) => [
  body('productName')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('productName is required'),
  body('categoryId')
    [isUpdate ? 'optional' : 'exists']()
    .isInt({ min: 1 })
    .withMessage('categoryId must be a positive integer'),
  body('sku')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('sku is required'),
  body('price')
    [isUpdate ? 'optional' : 'exists']()
    .isFloat({ min: 0 })
    .withMessage('price must be a non-negative number'),
  body('stockQuantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('stockQuantity must be a non-negative integer'),
  body('reorderLevel')
    .optional()
    .isInt({ min: 0 })
    .withMessage('reorderLevel must be a non-negative integer'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  handleValidationErrors
];

const stockAdjustmentValidation = [
  body('transactionType')
    .isIn(['IN', 'OUT', 'ADJUSTMENT'])
    .withMessage('transactionType must be IN, OUT, or ADJUSTMENT'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('quantity must be a positive integer'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const orderValidation = [
  body('customerId').isInt({ min: 1 }).withMessage('customerId must be a positive integer'),
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('status')
    .optional()
    .isIn(ORDER_STATUSES)
    .withMessage(`status must be one of: ${ORDER_STATUSES.join(', ')}`),
  body('discountAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('discountAmount must be a non-negative number'),
  body('idempotencyKey').optional({ values: 'null' }).trim().isLength({ min: 1, max: 100 }),
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  handleValidationErrors
];

const paymentValidation = [
  body('orderId').isInt({ min: 1 }).withMessage('orderId must be a positive integer'),
  body('paymentReference').trim().notEmpty().withMessage('paymentReference is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be greater than 0'),
  body('paymentMethod')
    .isIn(PAYMENT_METHODS)
    .withMessage(`paymentMethod must be one of: ${PAYMENT_METHODS.join(', ')}`),
  body('status')
    .optional()
    .isIn(PAYMENT_STATUSES)
    .withMessage(`status must be one of: ${PAYMENT_STATUSES.join(', ')}`),
  handleValidationErrors
];

const targetValidation = [
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('targetMonth')
    .matches(/^\d{4}-\d{2}$/)
    .withMessage('targetMonth must be in YYYY-MM format'),
  body('targetAmount').isFloat({ gt: 0 }).withMessage('targetAmount must be greater than 0'),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateIdParam,
  parsePagination,
  registerValidation,
  loginValidation,
  employeeValidation,
  departmentValidation,
  customerValidation,
  categoryValidation,
  productValidation,
  stockAdjustmentValidation,
  orderValidation,
  paymentValidation,
  targetValidation
};
