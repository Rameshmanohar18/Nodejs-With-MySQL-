const AppError = require('../utils/AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMPLOYEE_STATUSES = ['active', 'inactive', 'on_leave'];
const ORDER_STATUSES = ['pending', 'processing', 'completed', 'cancelled'];

function isPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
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

/**
 * Validates employee creation or partial update payloads.
 */
function validateEmployeeBody(isUpdate = false) {
  return (req, _res, next) => {
    const body = req.body || {};
    const errors = [];

    if (!isUpdate || body.employeeName !== undefined) {
      if (!isNonEmptyString(body.employeeName)) {
        errors.push('employeeName is required and must be a non-empty string.');
      }
    }

    if (!isUpdate || body.email !== undefined) {
      if (!isNonEmptyString(body.email) || !EMAIL_REGEX.test(body.email.trim())) {
        errors.push('email is required and must be a valid email address.');
      }
    }

    if (!isUpdate || body.salary !== undefined) {
      const salary = Number(body.salary);
      if (!Number.isFinite(salary) || salary <= 0) {
        errors.push('salary is required and must be a positive number.');
      }
    }

    if (!isUpdate || body.departmentId !== undefined) {
      if (!isPositiveInt(body.departmentId)) {
        errors.push('departmentId is required and must be a positive integer.');
      }
    }

    if (body.managerId !== undefined && body.managerId !== null) {
      if (!isPositiveInt(body.managerId)) {
        errors.push('managerId must be a positive integer or null.');
      }
    }

    if (!isUpdate || body.joiningDate !== undefined) {
      if (!isNonEmptyString(body.joiningDate) || !DATE_REGEX.test(body.joiningDate.trim())) {
        errors.push('joiningDate is required in YYYY-MM-DD format.');
      }
    }

    if (body.status !== undefined && !EMPLOYEE_STATUSES.includes(body.status)) {
      errors.push(`status must be one of: ${EMPLOYEE_STATUSES.join(', ')}.`);
    }

    if (isUpdate && Object.keys(body).length === 0) {
      errors.push('Request body must contain at least one updatable field.');
    }

    if (errors.length > 0) {
      return next(new AppError(400, 'Validation failed.', errors));
    }

    return next();
  };
}

/**
 * Validates department creation payload.
 */
function validateDepartmentBody(req, _res, next) {
  const { departmentName, location } = req.body || {};
  const errors = [];
  if (!isNonEmptyString(departmentName)) errors.push('departmentName is required.');
  if (!isNonEmptyString(location)) errors.push('location is required.');
  if (errors.length > 0) return next(new AppError(400, 'Validation failed.', errors));
  return next();
}

/**
 * Validates customer creation payload.
 */
function validateCustomerBody(req, _res, next) {
  const { customerName, email, city } = req.body || {};
  const errors = [];
  if (!isNonEmptyString(customerName)) errors.push('customerName is required.');
  if (!isNonEmptyString(email) || !EMAIL_REGEX.test(email.trim())) {
    errors.push('email is required and must be valid.');
  }
  if (!isNonEmptyString(city)) errors.push('city is required.');
  if (errors.length > 0) return next(new AppError(400, 'Validation failed.', errors));
  return next();
}

/**
 * Validates product creation payload.
 */
function validateProductBody(req, _res, next) {
  const { productName, category, price, stockQuantity } = req.body || {};
  const errors = [];
  if (!isNonEmptyString(productName)) errors.push('productName is required.');
  if (!isNonEmptyString(category)) errors.push('category is required.');
  if (!Number.isFinite(Number(price)) || Number(price) < 0) {
    errors.push('price must be a non-negative number.');
  }
  if (
    stockQuantity !== undefined &&
    (!Number.isInteger(Number(stockQuantity)) || Number(stockQuantity) < 0)
  ) {
    errors.push('stockQuantity must be a non-negative integer.');
  }
  if (errors.length > 0) return next(new AppError(400, 'Validation failed.', errors));
  return next();
}

/**
 * Validates transactional order creation payload.
 */
function validateOrderBody(req, _res, next) {
  const { customerId, employeeId, status, items } = req.body || {};
  const errors = [];

  if (!isPositiveInt(customerId)) errors.push('customerId must be a positive integer.');
  if (!isPositiveInt(employeeId)) errors.push('employeeId must be a positive integer.');
  if (status !== undefined && !ORDER_STATUSES.includes(status)) {
    errors.push(`status must be one of: ${ORDER_STATUSES.join(', ')}.`);
  }
  if (!Array.isArray(items) || items.length === 0) {
    errors.push('items must be a non-empty array of { productId, quantity }.');
  } else {
    items.forEach((item, idx) => {
      if (!item || !isPositiveInt(item.productId)) {
        errors.push(`items[${idx}].productId must be a positive integer.`);
      }
      if (!item || !isPositiveInt(item.quantity)) {
        errors.push(`items[${idx}].quantity must be a positive integer.`);
      }
    });
  }

  if (errors.length > 0) return next(new AppError(400, 'Validation failed.', errors));
  return next();
}

module.exports = {
  validateIdParam,
  parsePagination,
  validateEmployeeBody,
  validateDepartmentBody,
  validateCustomerBody,
  validateProductBody,
  validateOrderBody
};
