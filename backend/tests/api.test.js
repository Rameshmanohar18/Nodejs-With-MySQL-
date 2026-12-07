const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { JWT_SECRET } = require('../middlewares/auth.middleware');
const app = require('../app');

function makeToken(userId, role = 'admin', username = 'admin') {
  return jwt.sign({ userId, role, username }, JWT_SECRET, { expiresIn: '1h' });
}

describe('Sales & Employee Analytics API (Jest + Supertest)', () => {
  const originalExecute = pool.execute.bind(pool);
  const originalQuery = pool.query.bind(pool);
  const originalGetConnection = pool.getConnection.bind(pool);

  beforeEach(() => {
    pool.execute = async (sql) => {
      // Auth middleware user lookup
      if (sql.includes('FROM users u') && sql.includes('WHERE u.user_id = ?')) {
        return [[{ userId: 1, username: 'admin', email: 'admin@company.com', isActive: 1, employeeId: 1, role: 'admin' }]];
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

  test('GET /api-docs.json serves OpenAPI 3.0 specification', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/api/employees']).toBeDefined();
    expect(res.body.paths['/api/payments']).toBeDefined();
  });

  test('GET /api/unknown returns 404 JSON error', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('Protected route returns 401 without Bearer token', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('RBAC blocks sales role from admin-only employee creation and audit logs (403)', async () => {
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ userId: 3, username: 'ananya', email: 'ananya@company.com', isActive: 1, employeeId: 8, role: 'sales' }]];
      }
      return [[]];
    };

    const salesToken = makeToken(3, 'sales', 'ananya');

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

  test('POST /api/auth/login verifies bcrypt password and issues JWT', async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ userId: 1, username: 'admin', email: 'admin@company.com', passwordHash: hash, isActive: 1, employeeId: 1, role: 'admin' }]];
      }
      return [{ insertId: 1 }];
    };

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@company.com', password: 'Password@123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('admin');
  });

  test('express-validator rejects invalid employee & order payloads with 400', async () => {
    const token = makeToken(1, 'admin', 'admin');

    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeName: '', email: 'bad', salary: -10 });
    expect(empRes.statusCode).toBe(400);
    expect(empRes.body.success).toBe(false);
    expect(Array.isArray(empRes.body.details)).toBe(true);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ customerId: 1, employeeId: 7, items: [] });
    expect(orderRes.statusCode).toBe(400);
  });

  test('GET /api/employees/analytics/ranking returns window-function ranking', async () => {
    const token = makeToken(1, 'admin', 'admin');
    pool.execute = async (sql) => {
      if (sql.includes('FROM users u')) {
        return [[{ userId: 1, username: 'admin', email: 'admin@company.com', isActive: 1, employeeId: 1, role: 'admin' }]];
      }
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
    expect(res.body.success).toBe(true);
    expect(res.body.data[0].employeeName).toBe('Arun');
    expect(res.body.data[0].rank).toBe(1);
  });

  test('POST /api/products/:id/stock prevents negative stock and rolls back (409)', async () => {
    const token = makeToken(1, 'admin', 'admin');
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
    const token = makeToken(1, 'admin', 'admin');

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
    expect(dupRes.body.message).toMatch(/Duplicate order prevented/i);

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
    const token = makeToken(1, 'admin', 'admin');

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM orders')) {
          return [[{ order_id: 9, order_number: 'ORD-2025-0009', status: 'processing', total_amount: 31000 }]];
        }
        if (sql.includes('FROM payments WHERE payment_reference')) {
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
    expect(res.body.message).toMatch(/Duplicate paymentReference/i);
  });
});
