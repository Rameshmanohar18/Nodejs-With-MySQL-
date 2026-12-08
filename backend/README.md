# Sales & Employee Analytics API — Backend Service

Backend implementation of the **Sales & Employee Analytics Platform** built with **Node.js**, **Express.js**, and **MySQL 8.0+**. For full architecture diagrams, engineering highlights, and project roadmap, see the root [README](../Readme.md).

## Quick Start

1. Copy `.env.example` to `.env` and configure your MySQL password and `JWT_SECRET`:
   ```powershell
   copy .env.example .env
   ```
2. Install dependencies and initialize all **38 tables** + **2 views**:
   ```powershell
   npm install
   npm run db:init
   ```
3. Start the API server:
   ```powershell
   npm run dev
   ```
4. Verify health and open interactive API documentation:
   - Health: `http://localhost:5000/api/health`
   - Swagger UI: `http://localhost:5000/api-docs`

## Available Scripts

| Command | Description |
| ------- | ----------- |
| `npm start` | Start production server (`node server.js`) |
| `npm run dev` | Start development server with auto-reload (`nodemon server.js`) |
| `npm run db:init` | Initialize `sales_analytics` schema, views, and seeded demo data |
| `npm test` | Run Jest + Supertest API test suite (`24` automated tests) |

## Seeded Demo Accounts (Password: `Password@123`)

| Organization | Email | Username | Role |
| ------------ | ----- | -------- | ---- |
| `Apex Corp India` (Org 1) | `admin@company.com` | `admin` | `admin` |
| `Apex Corp India` (Org 1) | `vikram@company.com` | `vikram` | `manager` |
| `Apex Corp India` (Org 1) | `ananya@company.com` | `ananya` | `sales` |
| `Apex Corp India` (Org 1) | `ramesh@company.com` | `ramesh` | `analyst` |
| `Beta Retail Holdings` (Org 2) | `admin@betaretail.in` | `beta_admin` | `admin` |

## Additional Documentation

- [API_Checking.md](./API_Checking.md) — Step-by-step Swagger & Postman testing walkthrough
- [database/practice_50_queries.sql](./database/practice_50_queries.sql) — 50 verified SQL queries for MySQL Workbench practice
