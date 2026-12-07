# Enterprise Sales Intelligence Platform — Backend (V2 Modules 1–3 + Release 1 Core)

Node.js + Express.js + MySQL REST API implementing **V2 Modules 1–3** (Multi-Tenant Organizations, Advanced Employee & HR Management, Advanced CRM) on top of the Release 1 core modules from [flow.md](../flow.md).

## Quick Start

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
3. Initialize and seed all **20 tables**:
   ```bash
   npm run db:init
   ```
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open Swagger UI at `http://localhost:5000/api-docs`.

## Seeded Demo Tenants & Accounts (Password: `Password@123`)

| Organization | Username | Email | Role |
| ------------ | -------- | ----- | ---- |
| `Apex Corp India` (Org 1) | `admin` | `admin@company.com` | `admin` |
| `Apex Corp India` (Org 1) | `vikram` | `vikram@company.com` | `manager` |
| `Apex Corp India` (Org 1) | `ananya` | `ananya@company.com` | `sales` |
| `Apex Corp India` (Org 1) | `ramesh` | `ramesh@company.com` | `analyst` |
| `Beta Retail Holdings` (Org 2) | `beta_admin` | `admin@betaretail.in` | `admin` |

## V2 Modules 1–3 Implemented

1. **Multi-Tenant Organization Management** (`/api/organizations`):
   - `POST /api/organizations/register` (atomic org + org admin creation)
   - `GET /api/organizations/me`, `GET /api/organizations/:id`, `GET /api/organizations/:id/usage`, `GET /api/organizations/:id/report`, `PATCH /api/organizations/:id/status`
   - Strict `organization_id` isolation across every query, composite unique constraints, and `ensureSameOrganization` protection.
2. **Advanced Employee & HR Management** (`/api/employees`, `/api/hr`):
   - Onboarding (`POST /api/employees/onboard`), offboarding (`POST /api/employees/:id/offboard`), department transfers (`POST /api/employees/:id/transfer-department`), manager reassignment (`PATCH /api/employees/:id/manager`), salary revisions (`POST /api/employees/:id/revise-salary`), salary & employment history (`GET /api/employees/:id/salary-history`, `GET /api/employees/:id/history`), department transfer reports, unassigned employees (`GET /api/employees/without-department`), and recursive CTE hierarchy (`GET /api/employees/hierarchy`).
   - Attendance tracking & conditional summary (`/api/hr/attendance`, `/api/hr/attendance/summary`) and leave requests with conditional approval (`/api/hr/leaves`, `/api/hr/leaves/:id/review`).
3. **Advanced CRM** (`/api/crm`, `/api/customers`):
   - Leads CRUD, assignment, status tracking, follow-up scheduling, atomic lead-to-customer conversion (`POST /api/crm/leads/:id/convert`), customer/lead interaction logs (`/api/crm/interactions`, `/api/crm/follow-ups`).
   - BI Analytics: segmentation (`/api/crm/analytics/segmentation`), high-value customers (`/api/crm/analytics/high-value`), churn risk (`/api/crm/analytics/churn`), purchase frequency & inter-order gaps (`/api/crm/analytics/purchase-frequency`), CLV (`/api/crm/analytics/clv`), and acquisition funnel (`/api/crm/analytics/acquisition`).
