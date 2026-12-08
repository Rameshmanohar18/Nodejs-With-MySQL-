const { validationResult, body } = require('express-validator');
const AppError = require('../utils/AppError');

const EMPLOYEE_STATUSES = ['active', 'inactive', 'on_leave', 'offboarded'];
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

function validateIdParam(paramName = 'id') {
  return (req, _res, next) => {
    if (!isPositiveInt(req.params[paramName])) {
      return next(new AppError(400, `Invalid ${paramName}: must be a positive integer.`));
    }
    req.params[paramName] = Number(req.params[paramName]);
    return next();
  };
}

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

const organizationRegisterValidation = [
  body('organizationName').trim().isLength({ min: 2, max: 150 }).withMessage('is required'),
  body('slug')
    .trim()
    .matches(/^[a-z0-9-]+$/)
    .withMessage('must contain lowercase letters, numbers, and hyphens only'),
  body('email').trim().isEmail().withMessage('must be a valid email'),
  body('plan').optional().isIn(['free', 'standard', 'enterprise']).withMessage('invalid plan'),
  body('adminUsername').trim().isLength({ min: 3, max: 60 }).withMessage('must be 3-60 characters'),
  body('adminEmail').trim().isEmail().withMessage('must be a valid email'),
  body('adminPassword').isString().isLength({ min: 6 }).withMessage('must be at least 6 characters'),
  handleValidationErrors
];

const registerValidation = [
  body('organizationId').optional().isInt({ min: 1 }).withMessage('must be a positive integer'),
  body('organizationSlug').optional().trim().notEmpty(),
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
  body('organizationSlug').optional().trim().notEmpty(),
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
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('departmentId must be a positive integer or null'),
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

const salaryRevisionValidation = [
  body('newSalary').isFloat({ gt: 0 }).withMessage('newSalary must be greater than 0'),
  body('changeReason').optional({ values: 'null' }).isString(),
  body('effectiveDate')
    .optional()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('effectiveDate must be YYYY-MM-DD'),
  handleValidationErrors
];

const departmentTransferValidation = [
  body('departmentId').isInt({ min: 1 }).withMessage('departmentId must be a positive integer'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const attendanceValidation = [
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('attendanceDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('attendanceDate must be YYYY-MM-DD'),
  body('status')
    .isIn(['present', 'absent', 'half_day', 'leave'])
    .withMessage('status must be present, absent, half_day, or leave'),
  body('checkIn').optional({ values: 'null' }).matches(/^\d{2}:\d{2}(:\d{2})?$/),
  body('checkOut').optional({ values: 'null' }).matches(/^\d{2}:\d{2}(:\d{2})?$/),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const leaveValidation = [
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('leaveType')
    .isIn(['annual', 'sick', 'casual', 'unpaid'])
    .withMessage('leaveType must be annual, sick, casual, or unpaid'),
  body('startDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('startDate must be YYYY-MM-DD'),
  body('endDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('endDate must be YYYY-MM-DD'),
  body('reason').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const leadValidation = [
  body('leadName').trim().notEmpty().withMessage('leadName is required'),
  body('email').trim().isEmail().withMessage('email must be valid'),
  body('city').trim().notEmpty().withMessage('city is required'),
  body('phone').optional({ values: 'null' }).trim().isLength({ min: 6, max: 25 }),
  body('company').optional({ values: 'null' }).trim().isString(),
  body('source').optional().trim().notEmpty(),
  body('status')
    .optional()
    .isIn(['new', 'contacted', 'qualified', 'proposal', 'converted', 'lost']),
  body('assignedTo').optional({ values: 'null' }).isInt({ min: 1 }),
  body('estimatedValue').optional().isFloat({ min: 0 }),
  handleValidationErrors
];

const interactionValidation = [
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('customerId').optional({ values: 'null' }).isInt({ min: 1 }),
  body('leadId').optional({ values: 'null' }).isInt({ min: 1 }),
  body('interactionType')
    .isIn(['call', 'email', 'meeting', 'demo', 'follow_up'])
    .withMessage('interactionType must be call, email, meeting, demo, or follow_up'),
  body('summary').trim().notEmpty().withMessage('summary is required'),
  body().custom((value) => {
    if (!value || (!value.customerId && !value.leadId)) {
      throw new Error('Either customerId or leadId must be provided');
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
  body('segment').optional().trim().notEmpty(),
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

const fulfillmentValidation = [
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('items.*.fulfilledQuantity')
    .isInt({ min: 0 })
    .withMessage('fulfilledQuantity must be a non-negative integer'),
  body('items.*.backorderedQuantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('backorderedQuantity must be a non-negative integer'),
  handleValidationErrors
];

const quotationValidation = [
  body('customerId').isInt({ min: 1 }).withMessage('customerId must be a positive integer'),
  body('employeeId').isInt({ min: 1 }).withMessage('employeeId must be a positive integer'),
  body('discountAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('discountAmount must be a non-negative number'),
  body('validUntil')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('validUntil must be YYYY-MM-DD'),
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  handleValidationErrors
];

const invoiceValidation = [
  body('orderId').isInt({ min: 1 }).withMessage('orderId must be a positive integer'),
  body('taxRateId').optional({ values: 'null' }).isInt({ min: 1 }),
  body('dueDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('dueDate must be YYYY-MM-DD'),
  handleValidationErrors
];

const warehouseValidation = [
  body('warehouseName').trim().notEmpty().withMessage('warehouseName is required'),
  body('code').trim().notEmpty().withMessage('code is required'),
  body('city').trim().notEmpty().withMessage('city is required'),
  handleValidationErrors
];

const warehouseStockAdjustValidation = [
  body('productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('transactionType')
    .isIn(['IN', 'OUT', 'DAMAGED', 'RETURNED'])
    .withMessage('transactionType must be IN, OUT, DAMAGED, or RETURNED'),
  body('quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const stockTransferValidation = [
  body('fromWarehouseId').isInt({ min: 1 }).withMessage('fromWarehouseId must be a positive integer'),
  body('toWarehouseId').isInt({ min: 1 }).withMessage('toWarehouseId must be a positive integer'),
  body('productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const stockReservationValidation = [
  body('warehouseId').isInt({ min: 1 }).withMessage('warehouseId must be a positive integer'),
  body('productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  body('orderId').optional({ values: 'null' }).isInt({ min: 1 }),
  handleValidationErrors
];

const taxRateValidation = [
  body('taxName').trim().notEmpty().withMessage('taxName is required'),
  body('ratePercent').isFloat({ min: 0, max: 100 }).withMessage('ratePercent must be between 0 and 100'),
  body('isDefault').optional().isBoolean(),
  handleValidationErrors
];

const expenseCategoryValidation = [
  body('categoryName').trim().notEmpty().withMessage('categoryName is required'),
  body('description').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const expenseValidation = [
  body('expenseCategoryId').isInt({ min: 1 }).withMessage('expenseCategoryId must be a positive integer'),
  body('title').trim().notEmpty().withMessage('title is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be greater than 0'),
  body('expenseDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('expenseDate must be YYYY-MM-DD'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const refundValidation = [
  body('paymentId').isInt({ min: 1 }).withMessage('paymentId must be a positive integer'),
  body('refundReference').trim().notEmpty().withMessage('refundReference is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be greater than 0'),
  body('reason').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const supplierValidation = (isUpdate = false) => [
  body('supplierName')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('supplierName is required'),
  body('email')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .isEmail()
    .withMessage('email must be valid'),
  body('city')
    [isUpdate ? 'optional' : 'exists']()
    .trim()
    .notEmpty()
    .withMessage('city is required'),
  body('contactName').optional({ values: 'null' }).trim().isString(),
  body('phone').optional({ values: 'null' }).trim().isString(),
  body('status').optional().isIn(['active', 'inactive']),
  handleValidationErrors
];

const purchaseOrderValidation = [
  body('supplierId').isInt({ min: 1 }).withMessage('supplierId must be a positive integer'),
  body('warehouseId').isInt({ min: 1 }).withMessage('warehouseId must be a positive integer'),
  body('expectedDeliveryDate')
    .optional({ values: 'null' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('expectedDeliveryDate must be YYYY-MM-DD'),
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
  body('items.*.orderedQuantity').isInt({ min: 1 }).withMessage('orderedQuantity must be >= 1'),
  body('items.*.unitCost').isFloat({ min: 0 }).withMessage('unitCost must be >= 0'),
  handleValidationErrors
];

const goodsReceiptValidation = [
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.poItemId').isInt({ min: 1 }).withMessage('poItemId must be a positive integer'),
  body('items.*.quantityReceived').isInt({ min: 1 }).withMessage('quantityReceived must be >= 1'),
  body('notes').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

const supplierPaymentValidation = [
  body('paymentAmount').isFloat({ gt: 0 }).withMessage('paymentAmount must be greater than 0'),
  body('supplierInvoiceNumber').optional({ values: 'null' }).trim().notEmpty(),
  handleValidationErrors
];

const approvalWorkflowValidation = [
  body('workflowName').trim().notEmpty().withMessage('workflowName is required'),
  body('entityType')
    .isIn(['discount', 'purchase_order', 'leave_request', 'refund', 'stock_adjustment', 'department_transfer'])
    .withMessage('invalid entityType'),
  body('minAmount').optional().isFloat({ min: 0 }),
  body('requiredLevels').optional().isInt({ min: 1, max: 5 }),
  body('slaHours').optional().isInt({ min: 1 }),
  handleValidationErrors
];

const approvalRequestValidation = [
  body('entityType')
    .isIn(['discount', 'purchase_order', 'leave_request', 'refund', 'stock_adjustment', 'department_transfer'])
    .withMessage('invalid entityType'),
  body('entityId').isInt({ min: 1 }).withMessage('entityId must be a positive integer'),
  body('amount').optional().isFloat({ min: 0 }),
  body('reason').optional({ values: 'null' }).isString(),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateIdParam,
  parsePagination,
  organizationRegisterValidation,
  registerValidation,
  loginValidation,
  employeeValidation,
  salaryRevisionValidation,
  departmentTransferValidation,
  attendanceValidation,
  leaveValidation,
  leadValidation,
  interactionValidation,
  departmentValidation,
  customerValidation,
  categoryValidation,
  productValidation,
  stockAdjustmentValidation,
  orderValidation,
  fulfillmentValidation,
  quotationValidation,
  invoiceValidation,
  warehouseValidation,
  warehouseStockAdjustValidation,
  stockTransferValidation,
  stockReservationValidation,
  taxRateValidation,
  expenseCategoryValidation,
  expenseValidation,
  refundValidation,
  supplierValidation,
  purchaseOrderValidation,
  goodsReceiptValidation,
  supplierPaymentValidation,
  approvalWorkflowValidation,
  approvalRequestValidation,
  paymentValidation,
  targetValidation
};
