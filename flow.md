Let's lock this in! 🔥 We're going to build a proper backend engineering project, not just a collection of SQL queries.

# **Sales & Employee Analytics API**

# **Project specification**

Finalized

# **JavaScript + Node.js + Express.js + MySQL**

Complexity

**Advanced**

Scope

**Backend only**

Learning mode

**Guided**

Estimated duration

**6 weeks**

**Core objective**

Build a production-oriented REST API that manages employees, customers, products, orders, payments and sales analytics while developing strong SQL and Node.js skills.

## **1. Final technology stack**

| Technology        | Usage                        |
| ----------------- | ---------------------------- |
| JavaScript        | Backend programming          |
| Node.js           | Runtime                      |
| Express.js        | REST API framework           |
| MySQL 8.0+        | Relational database          |
| mysql2            | MySQL connection and queries |
| Postman           | API testing                  |
| dotenv            | Environment configuration    |
| bcrypt            | Password hashing             |
| jsonwebtoken      | Authentication               |
| express-validator | Request validation           |
| Jest + Supertest  | Automated testing            |
| Swagger           | API documentation            |
| Git + GitHub      | Version control              |

**Architecture decision:** JavaScript with CommonJS (`require` / `module.exports`) for Version 1. We'll use `mysql2/promise` and async/await.

## **2. Complete functional requirements**

The application will have 8 major modules and 13 database tables.

### **Module 1 — Organization and employee management**

Tables:

- `departments`
- `employees`

Requirements:

1. Create, update and retrieve employees.
2. Activate and deactivate employees.
3. Assign employees to departments.
4. Assign managers to employees.
5. Retrieve employees by department.
6. Search by name, email and salary range.
7. Find employees without managers.
8. Retrieve employee reporting hierarchy.
9. Find highest-paid employees in each department.
10. Calculate average salary department-wise.

SQL coverage: CRUD, WHERE, LIKE, BETWEEN, NULL, JOINs, SELF JOIN, GROUP BY, subqueries, RANK.

### **Module 2 — Authentication and authorization**

Tables:

- `users`
- `roles`

Requirements:

1. User registration.
2. Login and logout.
3. Password hashing.
4. JWT authentication.
5. Role-based access control.
6. Admin-only employee management.
7. Restrict access to sensitive analytics.
8. Account activation and deactivation.

### **Module 3 — Customer management**

Table:

\- `customers`

Requirements:

1. Register customers.
2. Update customer details.
3. Search customers by city.
4. Find customers who never ordered.
5. Identify inactive customers.
6. Calculate customer lifetime spending.
7. Rank customers by purchase amount.
8. Find customers with repeated purchases.

### **Module 4 — Product and inventory management**

Tables:

- `categories`
- `products`
- `inventory_transactions`

Requirements:

1. Create and update products.
2. Manage product categories.
3. Track stock quantity.
4. Record stock additions and reductions.
5. Find low-stock products.
6. Find products never sold.
7. Identify top-selling products.
8. Track inventory movement.
9. Prevent negative stock.
10. Maintain stock transaction history.

### **Module 5 — Sales and order management**

Tables:

- `orders`
- `order_items`

Requirements:

1. Create customer orders.
2. Add multiple products to an order.
3. Calculate order totals.
4. Apply discounts.
5. Update order status.
6. Cancel orders.
7. Retrieve complete order details.
8. Calculate average order value.
9. Identify repeat customers.
10. Generate order reports.

### **Module 6 — Payment management**

Table:

\- `payments`

Requirements:

1. Record payments.
2. Support multiple payment attempts.
3. Track successful, failed and pending payments.
4. Identify unpaid orders.
5. Calculate successful payment revenue.
6. Prevent duplicate payment references.
7. Track payment history.

### **Module 7 — Employee performance analytics**

Table:

\- `employee_targets`

Requirements:

1. Set monthly employee sales targets.
2. Calculate actual sales.
3. Compare target vs actual sales.
4. Identify target achievers.
5. Rank employees by monthly revenue.
6. Compare current and previous month performance.
7. Calculate department-wise performance.
8. Find top-performing employees.

### **Module 8 — Audit and reporting**

Table:

\- `audit_logs`

Requirements:

1. Track important create/update/delete operations.
2. Record who performed an action.
3. Record action timestamps.
4. Generate monthly revenue reports.
5. Generate department performance reports.
6. Generate top customer reports.
7. Generate product sales reports.
8. Generate employee ranking reports.

## **3. Final database design**

13 tables · MySQL relational design

| Table                  | Primary purpose        | Important relationships       |
| ---------------------- | ---------------------- | ----------------------------- |
| departments            | Department information | Has many employees            |
| employees              | Employee records       | Department, manager           |
| roles                  | Application roles      | Has many users                |
| users                  | Login accounts         | Optional employee association |
| customers              | Customer records       | Has many orders               |
| categories             | Product categories     | Has many products             |
| products               | Product catalogue      | Category, order items         |
| orders                 | Customer orders        | Customer, employee            |
| order_items            | Products in orders     | Orders, products              |
| payments               | Payment attempts       | Orders                        |
| inventory_transactions | Stock movements        | Products, users               |
| employee_targets       | Sales targets          | Employees                     |
| audit_logs             | Activity history       | Users                         |

Important database constraints:

- Primary keys for every table.
- Foreign keys for relationships.
- Unique employee emails and customer emails.
- Unique usernames and payment references.
- Appropriate `NOT NULL` and `CHECK` constraints.
- Decimal data types for monetary values.
- Indexes on frequently filtered and joined columns.
- Soft deletion for records that need historical retention.

We'll design the actual column definitions, indexes and foreign-key rules before implementing the modules.

## **4. SQL learning requirements**

This is the most important part of the project.

| SQL category         | Topics you must implement                  |
| -------------------- | ------------------------------------------ |
| Fundamentals         | SELECT, INSERT, UPDATE, DELETE, DISTINCT   |
| Filtering            | WHERE, AND, OR, IN, BETWEEN, LIKE, IS NULL |
| Sorting              | ORDER BY, LIMIT, OFFSET                    |
| Aggregations         | COUNT, SUM, AVG, MIN, MAX                  |
| Grouping             | GROUP BY, HAVING                           |
| Joins                | INNER, LEFT, RIGHT, CROSS, SELF            |
| Subqueries           | Scalar, multi-row, correlated              |
| Conditions           | EXISTS, NOT EXISTS, IN, NOT IN             |
| Window functions     | ROW_NUMBER, RANK, DENSE_RANK               |
| Analytical functions | LAG, LEAD, SUM OVER, AVG OVER              |
| Advanced queries     | CTE, recursive CTE, CASE, UNION            |
| Transactions         | START TRANSACTION, COMMIT, ROLLBACK        |
| Optimization         | Indexes, EXPLAIN, query optimization       |

We'll use real business requirements to practise each concept.

## **5. API requirements**

Target: 35–45 endpoints.

| Module         | Example endpoints                           |
| -------------- | ------------------------------------------- |
| Employees      | `/api/employees`, `/api/employees/:id`      |
| Departments    | `/api/departments`                          |
| Customers      | `/api/customers`, `/api/customers/inactive` |
| Products       | `/api/products`, `/api/products/low-stock`  |
| Orders         | `/api/orders`, `/api/orders/:id`            |
| Payments       | `/api/payments`, `/api/payments/:id`        |
| Analytics      | `/api/analytics/monthly-sales`              |
| Rankings       | `/api/analytics/employee-rankings`          |
| Reports        | `/api/reports/department-performance`       |
| Authentication | `/api/auth/register`, `/api/auth/login`     |

All endpoints should support appropriate validation, error handling and authorization.

## **6. Production engineering requirements**

We'll also cover:

- SQL injection prevention.
- Connection pooling.
- Transactions and rollback.
- Deadlock handling.
- Concurrent stock updates.
- Duplicate order prevention.
- Pagination and filtering.
- Database indexes.
- Query execution plans.
- Centralized error handling.
- Request validation.
- Structured logging.
- Automated tests.
- Safe database migrations.
- Environment-based configuration.

## **7. Six-week implementation roadmap**

1. **Week 1 — Foundation**

   Node.js setup, Express architecture, MySQL connection, database schema, seed data and CRUD.

   Starting now
2. **Week 2 — SQL fundamentals and JOINs**

   Filtering, sorting, pagination, joins and multi-table queries.
3. **Week 3 — Aggregations and subqueries**

   Business analytics, correlated subqueries, EXISTS and reporting.
4. **Week 4 — Advanced SQL**

   Window functions, ranking, CTEs, recursive queries and performance analytics.
5. **Week 5 — Production backend**

   Authentication, authorization, transactions, indexes, concurrency and security.
6. **Week 6 — Testing and optimization**

   Automated testing, Swagger, query optimization, documentation and interview scenarios.

# **Phase 1 — Project foundation**

Starting now

Our first objective is to establish a working Node.js + Express.js + MySQL backend.

We won't jump into 13 tables immediately. We'll build the foundation, verify the database connection and then create the schema in manageable steps.

## **Task 1 — Environment setup**

### **Step 1: Check your installed software**

Open your terminal and execute:

```
node -v
npm -v
mysql --version
```

You need:

- Node.js LTS.
- npm.
- MySQL Server 8.0 or later.
- MySQL Workbench (recommended).

### **Step 2: Create the project**

Create a folder called `sales-employee-analytics`.

```
mkdir sales-employee-analytics

cd sales-employee-analytics

npm init -y
```

Install dependencies:

```
npm install express mysql2 dotenv

npm install --save-dev nodemon
```

### **Step 3: Create the folder structure**

```
sales-employee-analytics/
│
├── src/
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── routes/
│   ├── middleware/
│   ├── validators/
│   │
│   ├── app.js
│   └── server.js
│
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── migrations/
│
├── tests/
│
├── .env
├── .gitignore
└── package.json
```

### **Step 4: Configure package.json**

Add these scripts inside your existing `package.json`:

```
"scripts": {
  "start": "node src/server.js",
  "dev": "nodemon src/server.js"
}
```

### **Step 5: Create the environment file**

`.env`

```
PORT=5000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=sales_analytics

NODE_ENV=development
```

Replace the password with your actual local MySQL password.

`.gitignore`

```
node_modules/
.env
coverage/
```

### **Step 6: Create the MySQL connection**

`src/config/db.js`

```
const mysql = require("mysql2/promise");
require("dotenv").config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool;
```

**Why connection pooling?**

Imagine 100 users sending API requests simultaneously.

Without pooling, your application could repeatedly open and close database connections.

With a connection pool, connections can be reused, improving resource management and performance.

### **Step 7: Create your Express application**

`src/app.js`

```
const express = require("express");
const db = require("./config/db");

const app = express();

app.use(express.json());

app.get("/api/health", async (req, res, next) => {
    try {
        await db.query("SELECT 1");

        res.status(200).json({
            success: true,
            message: "API and MySQL are working!"
        });

    } catch (error) {
        next(error);
    }
});

app.use((error, req, res, next) => {
    console.error(error);

    res.status(500).json({
        success: false,
        message: "Internal server error"
    });
});

module.exports = app;
```

`src/server.js`

```
require("dotenv").config();

const app = require("./app");

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
```

### **Step 8: Start your backend**

```
npm run dev
```

Open this URL in your browser or Postman:

`http://localhost:5000/api/health`

**Expected response**

HTTP 200

```
{
  "success": true,
  "message": "API and MySQL are working!"
}
```

## **8. Phase 1 — Your first checkpoint**

**Implementation checklist**

## **0/8**

Check Node.js, npm and MySQL versions

Create the project folder

Install Express, mysql2 and dotenv

Create the folder structure

Configure package.json scripts

Create .env and .gitignore

Implement the MySQL connection pool

Start Express server and test the health endpoint

**Your first assignment:** Complete Task 1 and send me these three things:

1. Your Node.js, npm and MySQL versions.
2. Whether the project folder and files are created.
3. The response you get from `/api/health`, or the error if it doesn't work.

I'll review your setup before moving to **Phase 1, Task 2: Database schema design and creation of all 13 relational tables**.

One rule for this project: I'll explain the SQL query first, ask you to understand or attempt it, and then show how to integrate it into Node.js. That's how we turn SQL knowledge into actual backend engineering skills. 💪