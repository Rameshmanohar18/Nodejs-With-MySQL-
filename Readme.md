# Sales & Employee Analytics Platform

![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20RBAC-blue)
![Swagger](https://img.shields.io/badge/Docs-OpenAPI%203.0-85EA2D?logo=swagger&logoColor=black)
![Jest](https://img.shields.io/badge/Tests-Jest%20%2B%20Supertest-C21325?logo=jest&logoColor=white)

A production-oriented, multi-tenant **REST API & SQL Analytics Backend** built with **Node.js**, **Express.js**, and **MySQL 8.0+**. Engineered to demonstrate core backend architecture patterns: tenant data isolation, role-based access control (RBAC), ACID transaction safety under concurrency, and advanced relational SQL analytics.

---

## Key Engineering Highlights

| Engineering Problem | Implemented Solution |
| ------------------- | -------------------- |
| **Multi-Tenant Data Isolation** | Root `organizations` entity with `organization_id` foreign keys, composite unique constraints, tenant-scoped queries, suspended-org blocking, and route-level `ensureSameOrganization` checks. |
| **Overselling & Race Conditions** | Transactional order placement (`createOrder`) locks target product rows in ascending `product_id` order with `SELECT ... FOR UPDATE`, prevents negative stock, and retries transient `ER_LOCK_DEADLOCK` errors (`withDeadlockRetry`). |
| **Duplicate Requests & Double Approvals** | Order creation supports `idempotencyKey` deduplication (`409 Conflict`), payment recording rejects duplicate `paymentReference`s, and leave approvals use conditional state updates (`WHERE status = 'pending'`). |
| **Security & Access Control** | `bcrypt` password hashing, JWT Bearer authentication, 4-role RBAC (`admin`, `manager`, `sales`, `analyst`), `express-validator` input schemas, and parameterized SQL queries throughout. |
| **Auditability & Soft Retention** | Atomic `audit_logs` and `inventory_transactions` trails inside database transactions, paired with `deleted_at` soft deletes to preserve historical sales and HR records. |
| **Advanced Relational SQL** | Window functions (`DENSE_RANK`, `RANK`, `ROW_NUMBER`, `LAG`, `LEAD`, `SUM() OVER`), `WITH RECURSIVE` multi-level org hierarchy, correlated subqueries, `EXISTS`/`NOT EXISTS`, and composite tenant indexing. |

---

## System Architecture

```mermaid
flowchart LR
    Client["Client / Postman / Swagger UI"] --> Middleware["Express Middlewares\n(Logger · JWT Auth · RBAC · Tenant Guard · express-validator)"]
    Middleware --> Routes["Modular Routes (21 route files · 157 business APIs)"]
    Routes --> Controllers["Controllers (HTTP Parsing & Status Codes)"]
    Controllers --> Services["Services (Business Rules & ACID Transactions)"]
    Services --> Repositories["Repositories / Parameterized SQL (mysql2/promise Pool)"]
    Repositories --> MySQL[("MySQL 8.0+\n38 Tables · 2 Views · Composite Indexes")]
```

---

## Tech Stack

- **Runtime & Framework:** Node.js (v22+), Express.js (CommonJS)
- **Database:** MySQL 8.0+ (`mysql2/promise` connection pooling with `decimalNumbers: true`)
- **Security & Validation:** `bcrypt`, `jsonwebtoken`, `express-validator`
- **API Documentation:** OpenAPI 3.0 via `swagger-ui-express` (`/api-docs` & `/api-docs.json`)
- **Testing & Tooling:** Jest, Supertest, `dotenv`, `nodemon`

---

## Modules & API Coverage (157 Business Endpoints + 3 System Endpoints)

| Module | Base Paths | Key Capabilities |
| ------ | ---------- | ---------------- |
| **Multi-Tenant Organizations** | `/api/organizations` | Atomic org + admin onboarding (`/register`), usage metrics (`/:id/usage`), executive reports (`/:id/report`), org activation/suspension (`/:id/status`), cross-tenant blocking |
| **Auth & User Management** | `/api/auth`, `/api/users` | `register`, `login`, `logout`, `me`, admin user activation/deactivation, role assignment |
| **Organization, HR & Employees** | `/api/departments`, `/api/employees`, `/api/hr` | Employee onboarding/offboarding, department transfers, manager reassignment, unassigned-dept queries, `WITH RECURSIVE` reporting hierarchy, salary revisions & `LEAD()` history, attendance summaries, conditional leave approval |
| **Customers & CRM** | `/api/customers`, `/api/crm` | Customer CRUD, inactive/repeat buyers, lead pipeline & assignment, follow-up scheduling, atomic lead-to-customer conversion, interaction logs, segmentation, churn, `LAG()` purchase frequency, CLV & acquisition funnel |
| **Catalog & Multi-Warehouse Inventory** | `/api/categories`, `/api/products`, `/api/warehouses` | Low-stock alerts, never-sold products, top-selling analytics, warehouse stock tracking, inter-warehouse transfers (`FOR UPDATE` + deadlock retry), pending-order stock reservations/releases, damaged/returned stock, valuation & discrepancy reports |
| **Sales Pipeline & Orders** | `/api/sales`, `/api/orders` | Quotations & expiration, `>10%` discount approval workflow, atomic quotation-to-order conversion, partial fulfillment & backorders, order status history, commissions, tax-inclusive invoices |
| **Finance, Payments & Refunds** | `/api/payments`, `/api/finance` | Multi-attempt payment tracking, duplicate `paymentReference` prevention, tax rates, expenses & categories, strict refund-limit validation, overdue invoices, reconciliation, customer statements, monthly P&L |
| **Procurement & Suppliers** | `/api/procurement` | Supplier profiles, purchase orders, partial & full goods receipts (auto-updating warehouse & catalog stock), supplier invoices & payments, supplier fulfillment & top-purchased product reports |
| **Approval & Workflow Engine** | `/api/approvals` | Configurable multi-level workflows (`discount`, `purchase_order`, `leave_request`, `refund`, `stock_adjustment`, `department_transfer`), SLA due dates, delegation, automatic overdue escalation, pending dashboard & entity sync |
| **Targets, Analytics, Reports & Audit** | `/api/targets`, `/api/analytics`, `/api/reports`, `/api/audit-logs` | Target vs. actuals, department payroll share, `LAG()` MoM revenue & employee performance comparisons, multi-table sales join reports, immutable `audit_logs` |

---

## Database Design (38 Tables + 2 Views)

| Domain | Tables |
| ------ | ------ |
| **Multi-Tenancy & Identity** | `organizations`, `roles`, `users` |
| **Organization & HR** | `departments`, `employees`, `employee_salary_history`, `employee_employment_history`, `employee_attendance`, `leave_requests` |
| **CRM** | `customers`, `leads`, `customer_interactions` |
| **Catalog & Warehouses** | `categories`, `products`, `warehouses`, `warehouse_stock`, `stock_transfers`, `inventory_transactions` |
| **Sales Pipeline & Orders** | `quotations`, `quotation_items`, `orders`, `order_items`, `order_status_history`, `invoices` |
| **Finance & Payments** | `tax_rates`, `payments`, `refunds`, `expense_categories`, `expenses` |
| **Procurement** | `suppliers`, `purchase_orders`, `purchase_order_items`, `goods_receipts` |
| **Approval Workflows** | `approval_workflows`, `approval_requests`, `approval_actions` |
| **Analytics & Audit** | `employee_targets`, `audit_logs` |
| **SQL Views** | `monthly_sales_report`, `employee_performance_summary` |

---

## Quick Start (Local Setup)

### 1. Prerequisites
- **Node.js** v18+ (verified on v22.23.2)
- **MySQL Server** 8.0+ (verified on MySQL 8.0.42)

### 2. Clone & Configure Environment

```bash
git clone https://github.com/Rameshmanohar18/Nodejs-With-MySQL-.git
cd "Nodejs-With-MySQL-/backend"
cp .env.example .env
```

Update `backend/.env` with your local MySQL credentials and JWT secret:

```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=sales_analytics
DB_CONNECTION_LIMIT=10

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
BCRYPT_SALT_ROUNDS=10
```

### 3. Install, Initialize Database & Run

```bash
npm install
npm run db:init
npm run dev
```

- **Health Check:** `http://localhost:5000/api/health`
- **Swagger Docs:** `http://localhost:5000/api-docs`

### Seeded Demo Accounts (Password: `Password@123`)

| Organization | Email | Username | Role |
| ------------ | ----- | -------- | ---- |
| Apex Corp India (Org 1) | `admin@company.com` | `admin` | `admin` |
| Apex Corp India (Org 1) | `vikram@company.com` | `vikram` | `manager` |
| Apex Corp India (Org 1) | `ananya@company.com` | `ananya` | `sales` |
| Apex Corp India (Org 1) | `ramesh@company.com` | `ramesh` | `analyst` |
| Beta Retail Holdings (Org 2) | `admin@betaretail.in` | `beta_admin` | `admin` |

---

## Testing & SQL Practice

### Automated API Tests (Jest + Supertest)

```bash
cd backend
npm test
```

Runs 24 automated tests in [backend/tests/api.test.js](backend/tests/api.test.js) covering OpenAPI spec generation, 401/403 auth & RBAC guards, cross-organization isolation, suspended tenant blocking, `express-validator` errors, conditional leave approval conflicts, CRM lead conversion rollbacks, quotation discount-approval gating, partial fulfillment bounds, warehouse transfer stock/reservation locks, refund-limit validation, partial goods-receipt & supplier overpayment checks, multi-level approval workflows, negative-stock rollbacks, order idempotency, and duplicate payment references (with mocked `mysql2` pool methods).

### SQL Practice Suite (50 Queries)

Open [backend/database/practice_50_queries.sql](backend/database/practice_50_queries.sql) in **MySQL Workbench** against `sales_analytics` to execute 50 verified SQL queries spanning fundamentals, aggregations, multi-table & self joins, correlated subqueries, window functions, recursive CTEs, HR/CRM analytics, and `EXPLAIN` plan analysis.

---

## Project Structure

```text
├── Readme.md
└── backend/
    ├── app.js                                   # Express setup, Swagger, middlewares & routes
    ├── server.js                                # HTTP server & graceful MySQL pool shutdown
    ├── package.json
    ├── .env.example
    ├── API_Checking.md                          # Postman & Swagger walkthrough
    ├── config/
    │   ├── db.js                                # mysql2/promise connection pool
    │   └── swagger.js                           # OpenAPI 3.0 specification
    ├── controllers/                             # 19 HTTP request/response controllers
    ├── services/                                # 19 business logic & transaction services
    ├── repositories/                            # 8 SQL data-access repositories
    ├── routes/                                  # 21 Express route modules
    ├── middlewares/                             # Auth/RBAC, validation, error mapper, logger
    ├── utils/                                   # AppError, asyncHandler, withDeadlockRetry
    ├── database/
    │   ├── schema.sql                           # 38 tables, composite indexes & 2 views
    │   ├── seed.sql                             # 2 demo organizations, HR, CRM, warehouse, finance, procurement & approvals
    │   ├── init.js                              # Automated DB schema + seed + bcrypt runner
    │   ├── queries.sql                          # Module 1-3 & BI reference queries
    │   ├── practice_50_queries.sql              # 50 verified SQL practice queries
    │   └── migrations/
    └── tests/
        └── api.test.js                          # Jest + Supertest API test suite (24 tests)
```

---

## Deployment Readiness

Configured for container/PaaS platforms such as **Railway**, **Render**, or **Google Cloud Run**:
- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check:** `/api/health`

---

## Future Roadmap

- Notification & background job queues with Redis + BullMQ (`notifications`, `background_jobs`)
- External webhooks (payment gateway signature verification & event idempotency) + CSV streaming import/export
- Docker / Docker Compose setup, GitHub Actions CI, and live-MySQL E2E & k6 load test suite
