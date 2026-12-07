const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Sales & Employee Analytics API',
    version: '2.0.0',
    description:
      'Production-style REST API managing organization hierarchy, RBAC authentication, customers, products & inventory, transactional orders, payments, sales targets, audit logs, and SQL analytics.'
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local development server'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Departments' },
    { name: 'Employees' },
    { name: 'Customers' },
    { name: 'Categories' },
    { name: 'Products' },
    { name: 'Orders' },
    { name: 'Payments' },
    { name: 'Targets' },
    { name: 'Analytics' },
    { name: 'Reports' },
    { name: 'AuditLogs' }
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        security: [],
        summary: 'API and MySQL health check',
        responses: { 200: { description: 'Healthy' }, 503: { description: 'Database disconnected' } }
      }
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Register a new user account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'email', 'password'],
                properties: {
                  username: { type: 'string', example: 'priya_sales' },
                  email: { type: 'string', example: 'priya.sales@company.com' },
                  password: { type: 'string', example: 'Password@123' },
                  roleName: { type: 'string', enum: ['sales', 'analyst'] }
                }
              }
            }
          }
        },
        responses: { 201: { description: 'User registered' }, 400: { description: 'Validation failed' } }
      }
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Authenticate and receive JWT Bearer token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['password'],
                properties: {
                  email: { type: 'string', example: 'admin@company.com' },
                  username: { type: 'string', example: 'admin' },
                  password: { type: 'string', example: 'Password@123' }
                }
              }
            }
          }
        },
        responses: { 200: { description: 'JWT issued' }, 401: { description: 'Invalid credentials' } }
      }
    },
    '/api/auth/logout': {
      post: { tags: ['Auth'], summary: 'Log out current user and write audit entry', responses: { 200: { description: 'Logged out' } } }
    },
    '/api/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated user profile', responses: { 200: { description: 'User profile' } } }
    },
    '/api/users': {
      get: { tags: ['Users'], summary: 'List all users (admin)', responses: { 200: { description: 'User list' } } }
    },
    '/api/users/{id}/status': {
      patch: {
        tags: ['Users'],
        summary: 'Activate or deactivate user account (admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'User status updated' } }
      }
    },
    '/api/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Update user role (admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'User role updated' } }
      }
    },
    '/api/departments': {
      get: { tags: ['Departments'], summary: 'List departments with salary & headcount stats', responses: { 200: { description: 'Department list' } } },
      post: { tags: ['Departments'], summary: 'Create department (admin)', responses: { 201: { description: 'Created' } } }
    },
    '/api/departments/empty': {
      get: { tags: ['Departments'], summary: 'List departments with zero employees', responses: { 200: { description: 'Empty departments' } } }
    },
    '/api/employees': {
      get: { tags: ['Employees'], summary: 'List employees with filters & pagination', responses: { 200: { description: 'Employee list' } } },
      post: { tags: ['Employees'], summary: 'Create employee (admin)', responses: { 201: { description: 'Employee created' } } }
    },
    '/api/employees/without-manager': {
      get: { tags: ['Employees'], summary: 'Find employees without a manager', responses: { 200: { description: 'Top-level employees' } } }
    },
    '/api/employees/hierarchy': {
      get: { tags: ['Employees'], summary: 'Recursive CTE reporting hierarchy', responses: { 200: { description: 'Hierarchy tree' } } }
    },
    '/api/employees/analytics/salary': {
      get: { tags: ['Employees'], summary: 'Company & department salary aggregations and bands', responses: { 200: { description: 'Salary analytics' } } }
    },
    '/api/employees/analytics/ranking': {
      get: { tags: ['Employees'], summary: 'Department salary ranking via window functions', responses: { 200: { description: 'Employee salary rankings' } } }
    },
    '/api/employees/{id}': {
      get: {
        tags: ['Employees'],
        summary: 'Get employee by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Employee details' } }
      },
      put: {
        tags: ['Employees'],
        summary: 'Update employee (admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Updated' } }
      },
      delete: {
        tags: ['Employees'],
        summary: 'Soft-delete employee (admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Soft-deleted' } }
      }
    },
    '/api/employees/{id}/status': {
      patch: {
        tags: ['Employees'],
        summary: 'Activate/deactivate employee (admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Status updated' } }
      }
    },
    '/api/customers': {
      get: { tags: ['Customers'], summary: 'List customers with city/search filters', responses: { 200: { description: 'Customers' } } },
      post: { tags: ['Customers'], summary: 'Register customer', responses: { 201: { description: 'Created' } } }
    },
    '/api/customers/inactive': {
      get: { tags: ['Customers'], summary: 'Identify inactive or never-ordered customers', responses: { 200: { description: 'Inactive customers' } } }
    },
    '/api/customers/analytics/lifetime-spend': {
      get: { tags: ['Customers'], summary: 'Customer lifetime spending & ranking', responses: { 200: { description: 'Lifetime spend rankings' } } }
    },
    '/api/customers/analytics/repeat-buyers': {
      get: { tags: ['Customers'], summary: 'Customers with repeated orders', responses: { 200: { description: 'Repeat buyers' } } }
    },
    '/api/customers/{id}': {
      get: { tags: ['Customers'], summary: 'Get customer by ID', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Customer' } } },
      put: { tags: ['Customers'], summary: 'Update customer details', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Updated' } } }
    },
    '/api/categories': {
      get: { tags: ['Categories'], summary: 'List product categories', responses: { 200: { description: 'Categories' } } },
      post: { tags: ['Categories'], summary: 'Create product category', responses: { 201: { description: 'Created' } } }
    },
    '/api/products': {
      get: { tags: ['Products'], summary: 'List products', responses: { 200: { description: 'Products' } } },
      post: { tags: ['Products'], summary: 'Create product with initial inventory log', responses: { 201: { description: 'Created' } } }
    },
    '/api/products/low-stock': {
      get: { tags: ['Products'], summary: 'Find products at or below reorder level', responses: { 200: { description: 'Low-stock products' } } }
    },
    '/api/products/unsold': {
      get: { tags: ['Products'], summary: 'Find products never sold', responses: { 200: { description: 'Unsold products' } } }
    },
    '/api/products/analytics/top-selling': {
      get: { tags: ['Products'], summary: 'Top-selling products by revenue', responses: { 200: { description: 'Top-selling products' } } }
    },
    '/api/products/{id}/stock': {
      post: {
        tags: ['Products'],
        summary: 'Transactional stock addition/reduction/adjustment',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Stock updated' }, 409: { description: 'Negative stock prevented' } }
      }
    },
    '/api/products/{id}/inventory-history': {
      get: {
        tags: ['Products'],
        summary: 'Inventory movement history for a product',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Inventory history' } }
      }
    },
    '/api/orders': {
      get: { tags: ['Orders'], summary: 'List orders', responses: { 200: { description: 'Orders' } } },
      post: { tags: ['Orders'], summary: 'Create transactional order with stock deduction & discount', responses: { 201: { description: 'Order created' } } }
    },
    '/api/orders/analytics/monthly': {
      get: { tags: ['Orders'], summary: 'Monthly revenue, running total, and MoM LAG', responses: { 200: { description: 'Monthly revenue' } } }
    },
    '/api/orders/analytics/summary': {
      get: { tags: ['Orders'], summary: 'Order totals and average order value', responses: { 200: { description: 'Summary' } } }
    },
    '/api/orders/{id}': {
      get: { tags: ['Orders'], summary: 'Get complete order with items and payments', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Order details' } } }
    },
    '/api/orders/{id}/status': {
      patch: { tags: ['Orders'], summary: 'Update order status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Status updated' } } }
    },
    '/api/orders/{id}/cancel': {
      post: { tags: ['Orders'], summary: 'Cancel order and restore inventory', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Order cancelled' } } }
    },
    '/api/payments': {
      get: { tags: ['Payments'], summary: 'List payment attempts & history', responses: { 200: { description: 'Payments' } } },
      post: { tags: ['Payments'], summary: 'Record order payment attempt', responses: { 201: { description: 'Payment recorded' } } }
    },
    '/api/payments/unpaid-orders': {
      get: { tags: ['Payments'], summary: 'Find unpaid or partially paid orders', responses: { 200: { description: 'Unpaid orders' } } }
    },
    '/api/payments/analytics/revenue': {
      get: { tags: ['Payments'], summary: 'Successful payment revenue by method', responses: { 200: { description: 'Payment revenue' } } }
    },
    '/api/payments/{id}/status': {
      patch: { tags: ['Payments'], summary: 'Update payment status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Payment status updated' } } }
    },
    '/api/targets': {
      get: { tags: ['Targets'], summary: 'Compare employee monthly sales targets vs actuals', responses: { 200: { description: 'Target comparisons' } } },
      post: { tags: ['Targets'], summary: 'Set or update monthly employee sales target', responses: { 201: { description: 'Target saved' } } }
    },
    '/api/analytics/monthly-sales': {
      get: { tags: ['Analytics'], summary: 'Monthly sales analytics', responses: { 200: { description: 'Monthly sales' } } }
    },
    '/api/analytics/employee-rankings': {
      get: { tags: ['Analytics'], summary: 'Employee monthly revenue rankings & target status', responses: { 200: { description: 'Rankings' } } }
    },
    '/api/analytics/employee-performance': {
      get: { tags: ['Analytics'], summary: 'Current vs previous month employee performance (LAG)', responses: { 200: { description: 'Performance comparison' } } }
    },
    '/api/analytics/department-performance': {
      get: { tags: ['Analytics'], summary: 'Department performance metrics', responses: { 200: { description: 'Department performance' } } }
    },
    '/api/reports/employee-sales': {
      get: { tags: ['Reports'], summary: 'Multi-table join sales report', responses: { 200: { description: 'Report' } } }
    },
    '/api/reports/department-salary-share': {
      get: { tags: ['Reports'], summary: 'Department salary share %', responses: { 200: { description: 'Report' } } }
    },
    '/api/reports/department-performance': {
      get: { tags: ['Reports'], summary: 'Department performance report', responses: { 200: { description: 'Report' } } }
    },
    '/api/reports/top-customers': {
      get: { tags: ['Reports'], summary: 'Top customers lifetime spend report', responses: { 200: { description: 'Report' } } }
    },
    '/api/reports/product-sales': {
      get: { tags: ['Reports'], summary: 'Product sales report', responses: { 200: { description: 'Report' } } }
    },
    '/api/reports/monthly-revenue': {
      get: { tags: ['Reports'], summary: 'Monthly revenue report', responses: { 200: { description: 'Report' } } }
    },
    '/api/audit-logs': {
      get: { tags: ['AuditLogs'], summary: 'Query immutable audit trail (admin)', responses: { 200: { description: 'Audit logs' } } }
    }
  }
};

module.exports = swaggerSpec;
