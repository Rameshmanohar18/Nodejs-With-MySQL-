# Sales & Employee Analytics API

Full 8-module, 13-table Node.js + Express.js + MySQL REST API built from [flow.md](../flow.md).

## Setup

1. Configure MySQL and JWT settings in `.env` (see `.env.example`):
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=sales_analytics
   JWT_SECRET=your_jwt_secret
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Initialize and seed all 13 tables:
   ```bash
   npm run db:init
   ```
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open interactive Swagger docs at `http://localhost:5000/api-docs`.

## Seeded Demo Accounts (Password: `Password@123`)

| Username | Email | Role |
| -------- | ----- | ---- |
| `admin` | `admin@company.com` | `admin` |
| `vikram` | `vikram@company.com` | `manager` |
| `ananya` | `ananya@company.com` | `sales` |
| `ramesh` | `ramesh@company.com` | `analyst` |

## Implemented Modules (8 Modules / 13 Tables)

1. **Organization & Employees** (`/api/departments`, `/api/employees`): CRUD, search, salary `BETWEEN` filtering, managerless filter, recursive CTE reporting hierarchy, soft delete, salary aggregations, and window-function ranking.
2. **Authentication & RBAC** (`/api/auth`, `/api/users`): `bcrypt` hashing, JWT auth, role-based access control (`admin`, `manager`, `sales`, `analyst`), and user activation/deactivation.
3. **Customers** (`/api/customers`): Registration, updates, city search, inactive/never-ordered customers, lifetime spend ranking, and repeat buyers.
4. **Products & Inventory** (`/api/categories`, `/api/products`): Categories, low-stock alerts, unsold products, top-selling analytics, negative-stock prevention, and `inventory_transactions` history.
5. **Sales & Orders** (`/api/orders`): Transactional multi-item orders with discounts, `idempotencyKey` duplicate prevention, `FOR UPDATE` locking + deadlock retry, status updates, and stock-restoring cancellation.
6. **Payments** (`/api/payments`): Payment attempt tracking, duplicate `paymentReference` prevention, unpaid order detection, and revenue by payment method.
7. **Employee Performance & Targets** (`/api/targets`, `/api/analytics`): Monthly sales targets vs actuals, target achievers, monthly revenue rankings, and `LAG()` month-over-month comparison.
8. **Audit & Reporting** (`/api/audit-logs`, `/api/reports`): Immutable `audit_logs` trail and multi-table management reports.
