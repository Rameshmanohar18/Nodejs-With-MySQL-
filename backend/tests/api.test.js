const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { pool } = require('../config/db');
const app = require('../app');

function makeRequest(server, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload)
            }
          : {}
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve({
              status: res.statusCode,
              body: data ? JSON.parse(data) : null
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('Validation, routing, and service integration checks', async (t) => {
  const originalExecute = pool.execute.bind(pool);
  const originalQuery = pool.query.bind(pool);
  const originalGetConnection = pool.getConnection.bind(pool);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  t.after(async () => {
    pool.execute = originalExecute;
    pool.query = originalQuery;
    pool.getConnection = originalGetConnection;
    await new Promise((resolve) => server.close(resolve));
  });

  await t.test('GET /unknown returns 404 JSON error', async () => {
    const res = await makeRequest(server, 'GET', '/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  await t.test('GET /api/employees/:id rejects non-numeric id with 400', async () => {
    const res = await makeRequest(server, 'GET', '/api/employees/abc');
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  await t.test('POST /api/employees rejects invalid body with 400', async () => {
    const res = await makeRequest(server, 'POST', '/api/employees', {
      employeeName: '',
      email: 'not-an-email',
      salary: -100
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.length >= 3);
  });

  await t.test('POST /api/orders rejects empty items array with 400', async () => {
    const res = await makeRequest(server, 'POST', '/api/orders', {
      customerId: 1,
      employeeId: 7,
      items: []
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  await t.test('GET /api/employees/analytics/ranking returns window-function ranking shape', async () => {
    pool.execute = async () => [
      [
        {
          employeeId: 1,
          employeeName: 'Arun',
          departmentId: 1,
          department: 'IT',
          salary: 75000,
          rank: 1,
          standardRank: 1,
          rowNumber: 1
        },
        {
          employeeId: 2,
          employeeName: 'Priya',
          departmentId: 1,
          department: 'IT',
          salary: 65000,
          rank: 2,
          standardRank: 2,
          rowNumber: 2
        }
      ]
    ];

    const res = await makeRequest(server, 'GET', '/api/employees/analytics/ranking');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0].employeeName, 'Arun');
    assert.equal(res.body.data[0].rank, 1);
  });

  await t.test('GET /api/employees returns paginated employee list', async () => {
    pool.execute = async () => [[{ total: 1 }]];
    pool.query = async () => [
      [
        {
          employeeId: 1,
          employeeName: 'Arun',
          email: 'arun@company.com',
          salary: 75000,
          departmentId: 1,
          department: 'IT',
          location: 'Chennai',
          managerId: null,
          managerName: null,
          joiningDate: '2022-03-15',
          status: 'active'
        }
      ]
    ];

    const res = await makeRequest(server, 'GET', '/api/employees?page=1&limit=10');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.pagination.total, 1);
  });

  await t.test('POST /api/orders rolls back transaction when stock is insufficient', async () => {
    let rolledBack = false;
    let released = false;

    pool.getConnection = async () => ({
      beginTransaction: async () => {},
      execute: async (sql) => {
        if (sql.includes('FROM customers')) return [[{ customer_id: 1 }]];
        if (sql.includes('FROM employees')) return [[{ employee_id: 7 }]];
        return [[]];
      },
      query: async () => [
        [{ product_id: 1, product_name: 'ProBook Laptop 15"', price: 65000, stock_quantity: 1 }]
      ],
      commit: async () => {},
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {
        released = true;
      }
    });

    const res = await makeRequest(server, 'POST', '/api/orders', {
      customerId: 1,
      employeeId: 7,
      items: [{ productId: 1, quantity: 5 }]
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(rolledBack, true);
    assert.equal(released, true);
  });
});
