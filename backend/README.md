# Sales & Employee Analytics Backend

Node.js + Express.js + MySQL backend implementing the **Sales & Employee Analytics System** described in [Readme.md](../Readme.md).

## Setup

1. Configure MySQL credentials in `.env` (copied from `.env.example`):
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=sales_analytics
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Initialize and seed the database (`schema.sql` + `seed.sql`):
   ```bash
   npm run db:init
   ```
4. Start the server:
   ```bash
   npm run dev
   ```

## API Endpoints

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| GET | `/health` | Health & MySQL connection check |
| GET | `/api/employees` | List employees (supports `page`, `limit`, `departmentId`, `status`, `minSalary`, `search`) |
| GET | `/api/employees/:id` | Get single employee with department and manager |
| POST | `/api/employees` | Create employee |
| PUT | `/api/employees/:id` | Update employee |
| DELETE | `/api/employees/:id` | Delete employee |
| GET | `/api/employees/analytics/salary` | Salary aggregations, subqueries, and salary bands |
| GET | `/api/employees/analytics/ranking` | Window-function ranking (`DENSE_RANK`, `RANK`, `ROW_NUMBER`) |
| GET | `/api/departments` | List departments with headcount and salary stats |
| GET | `/api/departments/empty` | Departments with zero employees (`NOT EXISTS`) |
| POST | `/api/departments` | Create department |
| GET | `/api/customers` | List customers with order totals |
| GET | `/api/customers/inactive` | Customers without orders |
| POST | `/api/customers` | Create customer |
| GET | `/api/products` | List products |
| GET | `/api/products/analytics/top-selling` | Top-selling products by revenue and units |
| POST | `/api/products` | Create product |
| GET | `/api/orders` | List orders |
| GET | `/api/orders/:id` | Get order with line items |
| POST | `/api/orders` | Create order atomically (transaction + `FOR UPDATE` stock deduction) |
| GET | `/api/orders/analytics/monthly` | Monthly revenue, running total, and `LAG()` MoM comparison |
| GET | `/api/reports/employee-sales` | Multi-table join report |
| GET | `/api/reports/department-salary-share` | Department payroll share % (`CTE` + `SUM() OVER ()`) |
