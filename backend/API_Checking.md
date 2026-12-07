Follow these steps to run your backend locally and test every API.

---

### Step 1 — Set Your MySQL Password in `.env`

Open [backend/.env](file:///f:/MERN-RAMESH-LEARNING/MERN%20Hands-On%20Projects/NODEJS%20with%20MySQL/backend/.env) and fill in your local MySQL `DB_PASSWORD` (and `DB_USER` if it is not `root`):

```js
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=sales_analytics
DB_CONNECTION_LIMIT=10

JWT_SECRET=dev_sales_analytics_jwt_secret_change_in_prod
JWT_EXPIRES_IN=1d
BCRYPT_SALT_ROUNDS=10
```

---

### Step 2 — Initialize & Seed the Database

In your terminal (inside the `backend` folder), run:

```powershell
cd backend
npm run db:init
```

This runs [schema.sql](file:///f:/MERN-RAMESH-LEARNING/MERN%20Hands-On%20Projects/NODEJS%20with%20MySQL/backend/database/schema.sql) and [seed.sql](file:///f:/MERN-RAMESH-LEARNING/MERN%20Hands-On%20Projects/NODEJS%20with%20MySQL/backend/database/seed.sql), creating all **20 tables**, views, 2 demo organizations, HR/CRM sample data, and hashed user accounts.

*(Expected output: `Database initialized and seeded successfully (13 tables).` — note that it initializes all 20 tables in `schema.sql`.)*

---

### Step 3 — Start the Backend Server

```powershell
npm run dev
```
*(Or `npm start` without nodemon.)*

Verify in your browser or terminal:
- Open **`http://localhost:5000/api/health`**
- Expected JSON:
  ```json
  {
    "success": true,
    "status": "ok",
    "database": "connected",
    "message": "API and MySQL are working!"
  }
  ```

---

### Step 4 — Test the APIs (3 Ways)

#### Way 1: Swagger UI (Fastest — Built Into Your Server)
1. Open **`http://localhost:5000/api-docs`** in your browser.
2. Open **`POST /api/auth/login`** → **Try it out** → send:
   ```json
   {
     "email": "admin@company.com",
     "password": "Password@123"
   }
   ```
3. Copy the `token` string from the response.
4. Click the green **Authorize** button at the top of Swagger UI, paste `<your_token>` (Swagger adds `Bearer ` automatically), and click **Authorize**.
5. Now click **Try it out** on any endpoint (e.g., `/api/employees/hierarchy`, `/api/crm/leads`, `/api/analytics/employee-rankings`).

---

#### Way 2: Postman / PowerShell (`Invoke-RestMethod`)

1. **Login to get a JWT** (password for all seeded accounts is `Password@123`):
   - Org 1 Admin: `admin@company.com`
   - Org 1 Manager: `vikram@company.com`
   - Org 1 Sales: `ananya@company.com`
   - Org 1 Analyst: `ramesh@company.com`
   - Org 2 Admin (for testing multi-tenant isolation): `admin@betaretail.in`

   In Postman:
   - `POST http://localhost:5000/api/auth/login`
   - Body (`raw` → `JSON`):
     ```json
     {
       "email": "admin@company.com",
       "password": "Password@123"
     }
     ```
2. **Add Authorization Header** on subsequent requests:
   - Tab **Authorization** → Type **Bearer Token** → paste your `token`.
3. **Sample Requests to Try Across Modules**:
   - **Module 1 (Multi-tenant isolation)**:
     - `GET http://localhost:5000/api/organizations/1/usage` → `200 OK`
     - `GET http://localhost:5000/api/organizations/2/usage` (while logged in as Org 1) → `403 Cross-organization access denied`
   - **Module 2 (HR & Employees)**:
     - `GET http://localhost:5000/api/employees/hierarchy` (Recursive CTE)
     - `GET http://localhost:5000/api/employees/without-department`
     - `POST http://localhost:5000/api/employees/4/revise-salary` with `{"newSalary": 55000, "changeReason": "Mid-year increment"}`
     - `GET http://localhost:5000/api/hr/attendance/summary`
     - `PATCH http://localhost:5000/api/hr/leaves/2/review` with `{"status": "approved", "reviewComment": "Approved"}`
   - **Module 3 (CRM)**:
     - `GET http://localhost:5000/api/crm/leads`
     - `POST http://localhost:5000/api/crm/leads/1/convert` with `{"segment": "enterprise"}`
     - `GET http://localhost:5000/api/crm/analytics/segmentation`
     - `GET http://localhost:5000/api/crm/analytics/purchase-frequency`
   - **Modules 4–8 (Inventory, Orders, Payments, Analytics, Audit)**:
     - `GET http://localhost:5000/api/products/low-stock`
     - `POST http://localhost:5000/api/orders` with `{"customerId": 1, "employeeId": 7, "discountAmount": 500, "idempotencyKey": "test-order-1", "items": [{"productId": 3, "quantity": 2}]}`
     - `GET http://localhost:5000/api/payments/unpaid-orders`
     - `GET http://localhost:5000/api/analytics/employee-rankings`
     - `GET http://localhost:5000/api/audit-logs`

---

#### Way 3: Run Automated Tests

```powershell
cd backend
npm test
```

Runs the 15 Jest + Supertest tests in [api.test.js](file:///f:/MERN-RAMESH-LEARNING/MERN%20Hands-On%20Projects/NODEJS%20with%20MySQL/backend/tests/api.test.js).