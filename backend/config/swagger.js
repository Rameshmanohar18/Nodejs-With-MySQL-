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
      url: '/',
      description: 'Current server'
    },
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
    { name: 'Organizations' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Departments' },
    { name: 'Employees' },
    { name: 'HR' },
    { name: 'Customers' },
    { name: 'CRM' },
    { name: 'Categories' },
    { name: 'Products' },
    { name: 'Orders' },
    { name: 'SalesPipeline' },
    { name: 'Warehouses' },
    { name: 'Finance' },
    { name: 'Procurement' },
    { name: 'Approvals' },
    { name: 'Payments' },
    { name: 'Targets' },
    { name: 'Analytics' },
    { name: 'Reports' },
    { name: 'AuditLogs' }
  ],
  paths: {
    '/api/organizations/register': {
      post: { tags: ['Organizations'], security: [], summary: 'Register new tenant organization + admin user', responses: { 201: { description: 'Organization registered' } } }
    },
    '/api/organizations/me': {
      get: { tags: ['Organizations'], summary: 'Get caller organization details', responses: { 200: { description: 'Organization' } } }
    },
    '/api/organizations/{id}/usage': {
      get: { tags: ['Organizations'], summary: 'Track organization usage metrics', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Usage stats' }, 403: { description: 'Cross-organization access denied' } } }
    },
    '/api/organizations/{id}/report': {
      get: { tags: ['Organizations'], summary: 'Organization-specific executive report', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Report' } } }
    },
    '/api/organizations/{id}/status': {
      patch: { tags: ['Organizations'], summary: 'Activate or suspend organization (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Status updated' } } }
    },
    '/api/employees/without-department': {
      get: { tags: ['Employees'], summary: 'Find employees with no assigned department', responses: { 200: { description: 'Unassigned employees' } } }
    },
    '/api/employees/onboard': {
      post: { tags: ['Employees'], summary: 'Onboard new employee with salary & employment history', responses: { 201: { description: 'Onboarded' } } }
    },
    '/api/employees/{id}/offboard': {
      post: { tags: ['Employees'], summary: 'Offboard employee and deactivate user access', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Offboarded' } } }
    },
    '/api/employees/{id}/transfer-department': {
      post: { tags: ['Employees'], summary: 'Transfer employee department with history log', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Transferred' } } }
    },
    '/api/employees/{id}/manager': {
      patch: { tags: ['Employees'], summary: 'Reassign employee manager', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Reassigned' } } }
    },
    '/api/employees/{id}/revise-salary': {
      post: { tags: ['Employees'], summary: 'Revise employee salary and append salary history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Salary revised' } } }
    },
    '/api/employees/{id}/salary-history': {
      get: { tags: ['Employees'], summary: 'Get employee salary revision history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Salary history' } } }
    },
    '/api/employees/{id}/history': {
      get: { tags: ['Employees'], summary: 'Get employee employment history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Employment history' } } }
    },
    '/api/employees/reports/department-transfers': {
      get: { tags: ['Employees'], summary: 'Department transfer report', responses: { 200: { description: 'Transfer report' } } }
    },
    '/api/hr/attendance': {
      get: { tags: ['HR'], summary: 'List attendance records', responses: { 200: { description: 'Attendance list' } } },
      post: { tags: ['HR'], summary: 'Record daily employee attendance', responses: { 201: { description: 'Attendance recorded' } } }
    },
    '/api/hr/attendance/summary': {
      get: { tags: ['HR'], summary: 'Conditional aggregation attendance summary', responses: { 200: { description: 'Summary' } } }
    },
    '/api/hr/leaves': {
      get: { tags: ['HR'], summary: 'List leave requests', responses: { 200: { description: 'Leave requests' } } },
      post: { tags: ['HR'], summary: 'Submit leave request', responses: { 201: { description: 'Submitted' } } }
    },
    '/api/hr/leaves/{id}/review': {
      patch: { tags: ['HR'], summary: 'Approve or reject pending leave request (conditional transition)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Reviewed' }, 409: { description: 'Already reviewed' } } }
    },
    '/api/crm/leads': {
      get: { tags: ['CRM'], summary: 'List CRM leads', responses: { 200: { description: 'Leads' } } },
      post: { tags: ['CRM'], summary: 'Create CRM lead', responses: { 201: { description: 'Lead created' } } }
    },
    '/api/crm/leads/{id}/assign': {
      patch: { tags: ['CRM'], summary: 'Assign lead to sales employee', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Assigned' } } }
    },
    '/api/crm/leads/{id}/status': {
      patch: { tags: ['CRM'], summary: 'Update lead pipeline status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Status updated' } } }
    },
    '/api/crm/leads/{id}/follow-up': {
      patch: { tags: ['CRM'], summary: 'Schedule next follow-up for lead', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Follow-up scheduled' } } }
    },
    '/api/crm/leads/{id}/convert': {
      post: { tags: ['CRM'], summary: 'Convert lead into customer atomically', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 201: { description: 'Lead converted' }, 409: { description: 'Already converted' } } }
    },
    '/api/crm/interactions': {
      get: { tags: ['CRM'], summary: 'List customer/lead interaction history', responses: { 200: { description: 'Interactions' } } },
      post: { tags: ['CRM'], summary: 'Record customer or lead interaction', responses: { 201: { description: 'Recorded' } } }
    },
    '/api/crm/follow-ups': {
      get: { tags: ['CRM'], summary: 'List scheduled follow-ups', responses: { 200: { description: 'Follow-ups' } } }
    },
    '/api/crm/analytics/segmentation': {
      get: { tags: ['CRM'], summary: 'Customer value segmentation', responses: { 200: { description: 'Segmentation' } } }
    },
    '/api/crm/analytics/high-value': {
      get: { tags: ['CRM'], summary: 'High-value customer identification', responses: { 200: { description: 'High-value customers' } } }
    },
    '/api/crm/analytics/churn': {
      get: { tags: ['CRM'], summary: 'Customer churn & inactivity analysis', responses: { 200: { description: 'Churn analysis' } } }
    },
    '/api/crm/analytics/purchase-frequency': {
      get: { tags: ['CRM'], summary: 'Purchase frequency & inter-order gap analysis (LAG)', responses: { 200: { description: 'Purchase frequency' } } }
    },
    '/api/crm/analytics/clv': {
      get: { tags: ['CRM'], summary: 'Customer lifetime value (CLV)', responses: { 200: { description: 'CLV rankings' } } }
    },
    '/api/crm/analytics/acquisition': {
      get: { tags: ['CRM'], summary: 'Customer acquisition & lead conversion report', responses: { 200: { description: 'Acquisition report' } } }
    },
    '/api/sales/quotations': {
      get: { tags: ['SalesPipeline'], summary: 'List sales quotations', responses: { 200: { description: 'Quotations' } } },
      post: { tags: ['SalesPipeline'], summary: 'Create quotation (auto-flags >10% discount for approval)', responses: { 201: { description: 'Created' } } }
    },
    '/api/sales/quotations/{id}/discount-approval': {
      patch: { tags: ['SalesPipeline'], summary: 'Approve or reject pending quotation discount', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Updated' }, 409: { description: 'Already reviewed' } } }
    },
    '/api/sales/quotations/{id}/convert': {
      post: { tags: ['SalesPipeline'], summary: 'Convert approved quotation into sales order', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 201: { description: 'Converted' }, 409: { description: 'Blocked' } } }
    },
    '/api/sales/invoices': {
      get: { tags: ['SalesPipeline'], summary: 'List invoices', responses: { 200: { description: 'Invoices' } } },
      post: { tags: ['SalesPipeline'], summary: 'Generate tax-inclusive invoice for order', responses: { 201: { description: 'Created' } } }
    },
    '/api/sales/commissions': {
      get: { tags: ['SalesPipeline'], summary: 'Sales commission report by employee', responses: { 200: { description: 'Commissions' } } }
    },
    '/api/orders/{id}/fulfill': {
      post: { tags: ['Orders'], summary: 'Record partial or full order item fulfillment & backorders', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Fulfillment updated' } } }
    },
    '/api/orders/{id}/history': {
      get: { tags: ['Orders'], summary: 'Order status transition history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Status history' } } }
    },
    '/api/warehouses': {
      get: { tags: ['Warehouses'], summary: 'List warehouses with stock totals', responses: { 200: { description: 'Warehouses' } } },
      post: { tags: ['Warehouses'], summary: 'Create warehouse', responses: { 201: { description: 'Created' } } }
    },
    '/api/warehouses/transfers': {
      get: { tags: ['Warehouses'], summary: 'List inter-warehouse stock transfers', responses: { 200: { description: 'Transfers' } } },
      post: { tags: ['Warehouses'], summary: 'Transfer stock between warehouses atomically', responses: { 201: { description: 'Transferred' }, 409: { description: 'Insufficient available stock' } } }
    },
    '/api/warehouses/reservations/reserve': {
      post: { tags: ['Warehouses'], summary: 'Reserve warehouse stock for pending orders', responses: { 200: { description: 'Reserved' } } }
    },
    '/api/warehouses/reservations/release': {
      post: { tags: ['Warehouses'], summary: 'Release reserved warehouse stock', responses: { 200: { description: 'Released' } } }
    },
    '/api/warehouses/{id}/stock/adjust': {
      post: { tags: ['Warehouses'], summary: 'Adjust warehouse stock (IN, OUT, DAMAGED, RETURNED)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Adjusted' } } }
    },
    '/api/warehouses/analytics/valuation': {
      get: { tags: ['Warehouses'], summary: 'Stock valuation report across warehouses', responses: { 200: { description: 'Valuation' } } }
    },
    '/api/warehouses/analytics/discrepancies': {
      get: { tags: ['Warehouses'], summary: 'Identify catalog vs warehouse stock discrepancies', responses: { 200: { description: 'Discrepancies' } } }
    },
    '/api/warehouses/analytics/reorder-recommendations': {
      get: { tags: ['Warehouses'], summary: 'Generate reorder recommendations', responses: { 200: { description: 'Recommendations' } } }
    },
    '/api/finance/tax-rates': {
      get: { tags: ['Finance'], summary: 'List tax rates', responses: { 200: { description: 'Tax rates' } } },
      post: { tags: ['Finance'], summary: 'Create tax rate', responses: { 201: { description: 'Created' } } }
    },
    '/api/finance/expenses': {
      get: { tags: ['Finance'], summary: 'List business expenses', responses: { 200: { description: 'Expenses' } } },
      post: { tags: ['Finance'], summary: 'Record business expense', responses: { 201: { description: 'Created' } } }
    },
    '/api/finance/refunds': {
      get: { tags: ['Finance'], summary: 'List refunds', responses: { 200: { description: 'Refunds' } } },
      post: { tags: ['Finance'], summary: 'Process refund with refund-limit validation', responses: { 201: { description: 'Refunded' }, 409: { description: 'Exceeds refundable balance' } } }
    },
    '/api/finance/invoices/overdue': {
      get: { tags: ['Finance'], summary: 'List overdue unpaid/partially-paid invoices', responses: { 200: { description: 'Overdue invoices' } } }
    },
    '/api/finance/reconciliation': {
      get: { tags: ['Finance'], summary: 'Orders, payments, refunds & receivables reconciliation', responses: { 200: { description: 'Reconciliation report' } } }
    },
    '/api/finance/customers/{id}/statement': {
      get: { tags: ['Finance'], summary: 'Customer financial account statement', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Account statement' } } }
    },
    '/api/finance/reports/pnl': {
      get: { tags: ['Finance'], summary: 'Monthly Profit & Loss (gross revenue, discounts, refunds, expenses, net profit)', responses: { 200: { description: 'P&L report' } } }
    },
    '/api/procurement/suppliers': {
      get: { tags: ['Procurement'], summary: 'List suppliers', responses: { 200: { description: 'Suppliers' } } },
      post: { tags: ['Procurement'], summary: 'Create supplier profile', responses: { 201: { description: 'Created' } } }
    },
    '/api/procurement/purchase-orders': {
      get: { tags: ['Procurement'], summary: 'List purchase orders', responses: { 200: { description: 'Purchase orders' } } },
      post: { tags: ['Procurement'], summary: 'Create purchase order', responses: { 201: { description: 'Created' } } }
    },
    '/api/procurement/purchase-orders/{id}/receive': {
      post: { tags: ['Procurement'], summary: 'Receive full or partial goods against approved PO', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Goods received' }, 409: { description: 'Over-receipt or unapproved PO' } } }
    },
    '/api/procurement/purchase-orders/{id}/payment': {
      patch: { tags: ['Procurement'], summary: 'Record supplier invoice & payment', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Payment recorded' } } }
    },
    '/api/procurement/analytics/supplier-performance': {
      get: { tags: ['Procurement'], summary: 'Supplier purchase totals & fulfillment rate', responses: { 200: { description: 'Supplier performance' } } }
    },
    '/api/procurement/analytics/top-purchased-products': {
      get: { tags: ['Procurement'], summary: 'Frequently purchased products report', responses: { 200: { description: 'Top purchased products' } } }
    },
    '/api/approvals/workflows': {
      get: { tags: ['Approvals'], summary: 'List approval workflows', responses: { 200: { description: 'Workflows' } } },
      post: { tags: ['Approvals'], summary: 'Create multi-level approval workflow', responses: { 201: { description: 'Created' } } }
    },
    '/api/approvals/requests': {
      get: { tags: ['Approvals'], summary: 'List approval requests', responses: { 200: { description: 'Requests' } } },
      post: { tags: ['Approvals'], summary: 'Submit approval request', responses: { 201: { description: 'Submitted' } } }
    },
    '/api/approvals/requests/{id}/act': {
      post: { tags: ['Approvals'], summary: 'Approve or reject at current workflow level', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Action recorded' } } }
    },
    '/api/approvals/requests/{id}/delegate': {
      post: { tags: ['Approvals'], summary: 'Delegate pending approval to another user', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Delegated' } } }
    },
    '/api/approvals/escalate-overdue': {
      post: { tags: ['Approvals'], summary: 'Escalate overdue pending approvals past SLA', responses: { 200: { description: 'Escalated' } } }
    },
    '/api/approvals/dashboard': {
      get: { tags: ['Approvals'], summary: 'Pending & overdue approval dashboard', responses: { 200: { description: 'Dashboard' } } }
    },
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
