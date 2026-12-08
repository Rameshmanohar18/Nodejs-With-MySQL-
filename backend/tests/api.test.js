const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { JWT_SECRET } = require('../middlewares/auth.middleware');
const app = require('../app');

function makeToken(userId, organizationId = 1, role = 'admin', username = 'admin') {
  return jwt.sign({ userId, organizationId, role, username }, JWT_SECRET, { expiresIn: '1h' });
}

const ORG1_ADMIN_ROW = {
  userId: 1,
  organizationId: 1,
  organizationName: 'Apex Corp India',
  organizationSlug: 'apex-corp',
  organizationStatus: 'active',
  username: 'admin',
  email: 'admin@company.com',
  isActive: 1,
  employeeId: 1,
  role: 'admin'
};

describe('Sales & Employee Analytics API — V2 Modules 1-3 + Core', () => {
  const originalExecute = pool.execute.bind(pool);
  const originalQuery = pool.query.bind(pool);
  const originalGetConnection = pool.getConnection.bind(pool);

  beforeEach(() => {
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u') && sql.includes('WHERE u.user_id = ?')) {
        return [[ORG1_ADMIN_ROW]];
      }
      return [[]];
    };
    pool.query = async () => [[]];
    pool.getConnection = originalGetConnection;
  });

  afterAll(async () => {
    pool.execute = originalExecute;
    pool.query = originalQuery;
    pool.getConnection = originalGetConnection;
  });

  test('GET /api-docs.json includes Organizations, HR, and CRM endpoints', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/api/organizations/register']).toBeDefined();
    expect(res.body.paths['/api/hr/leaves/{id}/review']).toBeDefined();
    expect(res.body.paths['/api/crm/leads/{id}/convert']).toBeDefined();
  });

  test('GET /api/unknown returns 404 JSON error', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('Protected route returns 401 without Bearer token', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.statusCode).toBe(401);
  });

  test('Multi-tenant isolation blocks suspended organizations and cross-organization access (403)', async () => {
    const org1Token = makeToken(1, 1, 'admin', 'admin');

    // Org 1 admin tries to view Org 2 usage
    const crossTenantRes = await request(app)
      .get('/api/organizations/2/usage')
      .set('Authorization', `Bearer ${org1Token}`);
    expect(crossTenantRes.statusCode).toBe(403);
    expect(crossTenantRes.body.message).toMatch(/Cross-organization access denied/i);

    // Suspended organization rejected during authenticate
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ ...ORG1_ADMIN_ROW, organizationStatus: 'suspended' }]];
      }
      return [[]];
    };
    const suspendedRes = await request(app)
      .get('/api/organizations/me')
      .set('Authorization', `Bearer ${org1Token}`);
    expect(suspendedRes.statusCode).toBe(403);
    expect(suspendedRes.body.message).toMatch(/suspended/i);
  });

  test('POST /api/organizations/register validates and creates organization + admin atomically', async () => {
    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('INSERT INTO organizations')) return [{ insertId: 10 }];
        if (sql.includes("role_name = 'admin'")) return [[{ role_id: 1 }]];
        if (sql.includes('INSERT INTO users')) return [{ insertId: 50 }];
        return [{ insertId: 1 }];
      },
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    pool.execute = async (sql) => {
      if (sql.includes('FROM organizations')) {
        return [[{ organizationId: 10, organizationName: 'Nova Tech', slug: 'nova-tech', email: 'ops@novatech.in', plan: 'enterprise', status: 'active' }]];
      }
      if (sql.includes('FROM users u')) {
        return [[{ userId: 50, organizationId: 10, organizationName: 'Nova Tech', organizationSlug: 'nova-tech', username: 'nova_admin', email: 'admin@novatech.in', isActive: 1, employeeId: null, role: 'admin' }]];
      }
      return [[]];
    };

    const res = await request(app).post('/api/organizations/register').send({
      organizationName: 'Nova Tech',
      slug: 'nova-tech',
      email: 'ops@novatech.in',
      plan: 'enterprise',
      adminUsername: 'nova_admin',
      adminEmail: 'admin@novatech.in',
      adminPassword: 'Password@123'
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.organization.slug).toBe('nova-tech');
    expect(res.body.data.adminUser.role).toBe('admin');
    expect(res.body.data.token).toBeTruthy();
  });

  test('RBAC blocks sales role from admin-only employee creation and audit logs (403)', async () => {
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ ...ORG1_ADMIN_ROW, userId: 3, username: 'ananya', role: 'sales' }]];
      }
      return [[]];
    };

    const salesToken = makeToken(3, 1, 'sales', 'ananya');

    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({
        employeeName: 'Test User',
        email: 'test@company.com',
        salary: 50000,
        departmentId: 1,
        joiningDate: '2025-05-01'
      });
    expect(empRes.statusCode).toBe(403);

    const auditRes = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${salesToken}`);
    expect(auditRes.statusCode).toBe(403);
  });

  test('POST /api/auth/login verifies bcrypt password and issues org-scoped JWT', async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ ...ORG1_ADMIN_ROW, passwordHash: hash }]];
      }
      return [{ insertId: 1 }];
    };

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@company.com', password: 'Password@123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.organizationId).toBe(1);
  });

  test('Module 2 HR: conditional leave approval prevents concurrent double-review (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM leave_requests l')) {
          return [[{ leaveId: 2, employeeId: 4, status: 'approved' }]];
        }
        if (sql.includes('UPDATE leave_requests')) {
          return [{ affectedRows: 0 }];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    const res = await request(app)
      .patch('/api/hr/leaves/2/review')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved', reviewComment: 'Second manager attempt' });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/already "approved"/i);
  });

  test('Module 2 HR: department transfer validates target department and logs history', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) return [[ORG1_ADMIN_ROW]];
      if (sql.includes('FROM employees e')) {
        return [[{ employeeId: 4, organizationId: 1, employeeName: 'Divya', departmentId: 1, department: 'IT', status: 'active' }]];
      }
      return [[]];
    };

    let historyInserted = false;
    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM departments')) return [[{ department_id: 3 }]];
        if (sql.includes('INSERT INTO employee_employment_history')) {
          historyInserted = true;
          return [{ insertId: 10 }];
        }
        return [{ insertId: 1 }];
      },
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    const res = await request(app)
      .post('/api/employees/4/transfer-department')
      .set('Authorization', `Bearer ${token}`)
      .send({ departmentId: 3, notes: 'Moved to Sales engineering' });

    expect(res.statusCode).toBe(200);
    expect(historyInserted).toBe(true);
  });

  test('Module 3 CRM: interaction validation requires customerId or leadId (400)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    const res = await request(app)
      .post('/api/crm/interactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId: 7,
        interactionType: 'call',
        summary: 'Missing target'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Module 3 CRM: converting an already converted lead returns 409 and rolls back', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM leads')) {
          return [[{ lead_id: 3, status: 'converted', converted_customer_id: 1 }]];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/crm/leads/3/convert')
      .set('Authorization', `Bearer ${token}`)
      .send({ segment: 'enterprise' });

    expect(res.statusCode).toBe(409);
    expect(rolledBack).toBe(true);
  });

  test('GET /api/employees/analytics/ranking returns window-function ranking', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) return [[ORG1_ADMIN_ROW]];
      return [
        [
          { employeeId: 1, employeeName: 'Arun', departmentId: 1, department: 'IT', salary: 75000, rank: 1, standardRank: 1, rowNumber: 1 },
          { employeeId: 2, employeeName: 'Priya', departmentId: 1, department: 'IT', salary: 65000, rank: 2, standardRank: 2, rowNumber: 2 }
        ]
      ];
    };

    const res = await request(app)
      .get('/api/employees/analytics/ranking')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data[0].employeeName).toBe('Arun');
    expect(res.body.data[0].rank).toBe(1);
  });

  test('POST /api/products/:id/stock prevents negative stock and rolls back (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async () => [[{ product_id: 6, product_name: 'Standing Desk Converter', stock_quantity: 5 }]],
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/products/6/stock')
      .set('Authorization', `Bearer ${token}`)
      .send({ transactionType: 'OUT', quantity: 20, notes: 'Over-deduct test' });

    expect(res.statusCode).toBe(409);
    expect(rolledBack).toBe(true);
  });

  test('POST /api/orders prevents duplicate idempotencyKey and rolls back on low stock', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('idempotency_key')) return [[{ order_id: 99 }]];
        return [[]];
      },
      query: async () => [[]],
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    const dupRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: 1,
        employeeId: 7,
        idempotencyKey: 'req-123',
        items: [{ productId: 1, quantity: 1 }]
      });
    expect(dupRes.statusCode).toBe(409);

    let rolledBack = false;
    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM customers')) return [[{ customer_id: 1, is_active: 1 }]];
        if (sql.includes('FROM employees')) return [[{ employee_id: 7, status: 'active' }]];
        return [[]];
      },
      query: async () => [
        [{ product_id: 1, product_name: 'ProBook Laptop 15"', price: 65000, stock_quantity: 1, is_active: 1 }]
      ],
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const stockRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: 1,
        employeeId: 7,
        items: [{ productId: 1, quantity: 5 }]
      });
    expect(stockRes.statusCode).toBe(409);
    expect(rolledBack).toBe(true);
  });

  test('POST /api/payments rejects duplicate paymentReference with 409', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM orders')) {
          return [[{ order_id: 9, order_number: 'ORD-2025-0009', status: 'processing', total_amount: 31000 }]];
        }
        if (sql.includes('FROM payments') && sql.includes('payment_reference')) {
          return [[{ payment_id: 1 }]];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderId: 9,
        paymentReference: 'PAY-2025-0001',
        amount: 31000,
        paymentMethod: 'upi'
      });

    expect(res.statusCode).toBe(409);
  });

  test('GET /api-docs.json includes Modules 4-6 (Sales, Warehouses, Finance)', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.paths['/api/sales/quotations']).toBeDefined();
    expect(res.body.paths['/api/warehouses/transfers']).toBeDefined();
    expect(res.body.paths['/api/finance/refunds']).toBeDefined();
  });

  test('Module 4 Sales: converting quotation with pending discount returns 409 and rolls back', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM quotations')) {
          return [[{ quotation_id: 1, quotation_number: 'QTN-2025-0001', status: 'sent', discount_status: 'pending', valid_until: '2026-12-31' }]];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/sales/quotations/1/convert')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/discount status/i);
    expect(rolledBack).toBe(true);
  });

  test('Module 4 Orders: partial fulfillment rejects exceeding ordered quantity (400)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM orders')) {
          return [[{ order_id: 9, order_number: 'ORD-2025-0009', status: 'processing', fulfillment_status: 'pending' }]];
        }
        if (sql.includes('FROM order_items')) {
          return [[{ order_item_id: 16, product_id: 6, quantity: 2, fulfilled_quantity: 0, backordered_quantity: 0 }]];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/orders/9/fulfill')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ productId: 6, fulfilledQuantity: 2, backorderedQuantity: 1 }]
      });

    expect(res.statusCode).toBe(400);
    expect(rolledBack).toBe(true);
  });

  test('Module 5 Warehouses: transfer rejects same warehouse (400) and insufficient available stock (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    const sameRes = await request(app)
      .post('/api/warehouses/transfers')
      .set('Authorization', `Bearer ${token}`)
      .send({ fromWarehouseId: 1, toWarehouseId: 1, productId: 6, quantity: 2 });
    expect(sameRes.statusCode).toBe(400);

    let rolledBack = false;
    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql, params) => {
        if (sql.includes('FROM warehouses')) {
          return [[{ warehouseId: params[0], warehouseName: `WH-${params[0]}`, isActive: 1 }]];
        }
        if (sql.includes('FROM products')) {
          return [[{ product_id: 6, product_name: 'Standing Desk Converter' }]];
        }
        return [[]];
      },
      query: async () => [
        [{ warehouse_id: 1, product_id: 6, quantity_on_hand: 5, reserved_quantity: 3 }]
      ],
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/warehouses/transfers')
      .set('Authorization', `Bearer ${token}`)
      .send({ fromWarehouseId: 1, toWarehouseId: 2, productId: 6, quantity: 4 });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/Available: 2/i);
    expect(rolledBack).toBe(true);
  });

  test('Module 6 Finance: refund rejects amount exceeding remaining refundable balance (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM payments')) {
          return [[{ payment_id: 7, order_id: 6, amount: 65500, status: 'success', payment_reference: 'PAY-2025-0006' }]];
        }
        if (sql.includes('FROM refunds') && sql.includes('refund_reference')) {
          return [[]];
        }
        if (sql.includes('alreadyRefunded')) {
          return [[{ alreadyRefunded: 65000 }]];
        }
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/finance/refunds')
      .set('Authorization', `Bearer ${token}`)
      .send({
        paymentId: 7,
        refundReference: 'REF-2025-TEST',
        amount: 1000,
        reason: 'Over-limit refund test'
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/remaining refundable balance \(500\)/i);
    expect(rolledBack).toBe(true);
  });

  test('GET /api-docs.json includes Modules 7-8 (Procurement & Approvals)', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.paths['/api/procurement/purchase-orders']).toBeDefined();
    expect(res.body.paths['/api/approvals/requests/{id}/act']).toBeDefined();
  });

  test('Module 7 Procurement: partial goods receipt rejects over-receiving and pending POs (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM purchase_orders')) {
          return [[{ purchase_order_id: 2, po_number: 'PO-2025-0002', warehouse_id: 1, status: 'partially_received' }]];
        }
        if (sql.includes('FROM purchase_order_items')) {
          return [[{ po_item_id: 2, product_id: 6, ordered_quantity: 10, received_quantity: 4 }]];
        }
        return [[]];
      },
      query: async (sql) => {
        if (sql.includes('FROM products')) return [[{ product_id: 6, stock_quantity: 5 }]];
        if (sql.includes('FROM warehouse_stock')) return [[{ warehouse_stock_id: 9, product_id: 6, quantity_on_hand: 5 }]];
        return [[]];
      },
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .post('/api/procurement/purchase-orders/2/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ poItemId: 2, quantityReceived: 7 }] });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/remaining ordered quantity is 6/i);
    expect(rolledBack).toBe(true);
  });

  test('Module 7 Procurement: supplier payment rejects exceeding remaining PO balance (409)', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');
    let rolledBack = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async () => [[{ purchase_order_id: 2, status: 'partially_received', total_amount: 80000, paid_amount: 50000 }]],
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {}
    });

    const res = await request(app)
      .patch('/api/procurement/purchase-orders/2/payment')
      .set('Authorization', `Bearer ${token}`)
      .send({ supplierInvoiceNumber: 'SUP-INV-204', paymentAmount: 40000 });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/remaining PO balance \(30000\)/i);
    expect(rolledBack).toBe(true);
  });

  test('Module 8 Approvals: multi-level approval advances level 1 -> 2, and rejection requires comment', async () => {
    const token = makeToken(1, 1, 'admin', 'admin');

    // Rejection without reason returns 400
    const badReject = await request(app)
      .post('/api/approvals/requests/2/act')
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'REJECTED', comment: '' });
    expect(badReject.statusCode).toBe(400);

    // Level 1 approval on a 2-level request advances current_level to 2 and stays pending
    let updatedStatus = null;
    let updatedLevel = null;
    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql, params) => {
        if (sql.includes('FROM approval_requests')) {
          return [[{ request_id: 2, entity_type: 'purchase_order', entity_id: 3, current_level: 1, required_levels: 2, status: 'pending' }]];
        }
        if (sql.includes('UPDATE approval_requests')) {
          updatedStatus = params[0];
          updatedLevel = params[1];
          return [{ affectedRows: 1 }];
        }
        return [{ insertId: 10 }];
      },
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    });

    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) return [[ORG1_ADMIN_ROW]];
      if (sql.includes('FROM approval_requests ar')) {
        return [[{ requestId: 2, currentLevel: 2, requiredLevels: 2, status: 'pending', entityType: 'purchase_order', entityId: 3 }]];
      }
      return [[]];
    };

    const okRes = await request(app)
      .post('/api/approvals/requests/2/act')
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED', comment: 'L1 finance check passed' });

    expect(okRes.statusCode).toBe(200);
    expect(updatedStatus).toBe('pending');
    expect(updatedLevel).toBe(2);
    expect(okRes.body.data.currentLevel).toBe(2);
  });
});
