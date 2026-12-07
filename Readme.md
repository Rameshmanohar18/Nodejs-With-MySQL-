Absolutely da! 🔥 I would suggest building **one small but production-style project** instead of doing separate SQL exercises for fundamentals, joins, aggregations, subqueries and window functions.

Let's build a mini project using **Node.js + Express.js + MySQL** that covers almost the entire SQL interview syllabus through one business scenario.

# **Mini Project: Sales & Employee Analytics System**

Recommended project

MySQL + Node.js + Express

**Objective:** Build a small backend application where a company manages employees, departments, customers, products and sales orders.

You'll write SQL queries to answer real business questions such as:

- Who is the highest-paid employee?
- Which department has the highest salary?
- Which customers have never placed an order?
- What is the monthly revenue?
- Who are the top 3 employees by salary in each department?
- Which products generate the highest revenue?
- Which employees earn more than their department's average salary?

This single project will give you practical SQL interview experience.

## **1. Project architecture**

## **React / Postman**

API requests

## **Node.js + Express.js**

Routes · Controllers · Services · Validation

## **MySQL Database**

SQL queries · Joins · Aggregations · Subqueries · Window functions

**Project duration:** 5–7 days at approximately 2 hours per day.

**Scope:** Backend only initially. Postman will be enough to test the APIs.

## **2. Database design — 6 tables**

We'll use six related tables.

**1. departments**

Master table

| Column          | Type         |
| --------------- | ------------ |
| department_id   | INT PK       |
| department_name | VARCHAR(100) |
| location        | VARCHAR(100) |

**2. employees**

| Column        | Type                |
| ------------- | ------------------- |
| employee_id   | INT PK              |
| employee_name | VARCHAR(100)        |
| email         | VARCHAR(150) UNIQUE |
| salary        | DECIMAL(10,2)       |
| department_id | INT FK              |
| manager_id    | INT FK, nullable    |
| joining_date  | DATE                |
| status        | VARCHAR(20)         |

**3. customers**

| Column        | Type                |
| ------------- | ------------------- |
| customer_id   | INT PK              |
| customer_name | VARCHAR(100)        |
| email         | VARCHAR(150) UNIQUE |
| city          | VARCHAR(100)        |
| created_at    | DATETIME            |

**4. products**

| Column         | Type          |
| -------------- | ------------- |
| product_id     | INT PK        |
| product_name   | VARCHAR(100)  |
| category       | VARCHAR(100)  |
| price          | DECIMAL(10,2) |
| stock_quantity | INT           |

**5. orders**

| Column       | Type          |
| ------------ | ------------- |
| order_id     | INT PK        |
| customer_id  | INT FK        |
| employee_id  | INT FK        |
| order_date   | DATETIME      |
| status       | VARCHAR(30)   |
| total_amount | DECIMAL(12,2) |

**6. order_items**

| Column        | Type          |
| ------------- | ------------- |
| order_item_id | INT PK        |
| order_id      | INT FK        |
| product_id    | INT FK        |
| quantity      | INT           |
| unit_price    | DECIMAL(10,2) |

## **3. Understand the table relationships**

[Medium](https://images.openai.com/static-rsc-4/cgRnu3cz027MCRl8n2uvm1Ms4eviOK3PujkAuojEHvwm6lrq3TzYqQ0HXBOf4UQinbwatOWNR5kzP2qNOp8MXSO0nzo6tGIrGc1IASXN7VbAJC18NT25WP3f6pnY2apT3nafdG4CldMu9SedIoYxyhp993sadNQk1NfftlJxFcM?purpose=inline)

[medium.com](https://medium.com/%40fredmokami/select-from-nobel-tutorial-sqlzoo-94e44a7ab6f1?utm_source=chatgpt.com)

The relationships:

- One department → Many employees.
- One employee → Many orders.
- One customer → Many orders.
- One order → Many order items.
- One product → Many order items.
- One employee → Many subordinate employees through manager_id.

This gives you enough relationships to practice almost every important type of SQL join.

## **4. SQL concepts this project will cover**

This is the most important part. We'll divide the implementation into 7 levels.

**Level 1 — SQL Fundamentals**

Beginner

1. CREATE DATABASE and CREATE TABLE
2. INSERT, UPDATE and DELETE
3. SELECT and DISTINCT
4. WHERE conditions
5. AND, OR, NOT
6. IN, BETWEEN, LIKE
7. ORDER BY and LIMIT
8. NULL handling using IS NULL and COALESCE
9. Primary keys and foreign keys
10. UNIQUE, NOT NULL and CHECK constraints

**Practice tasks:**

- Retrieve all employees.
- Find employees earning more than ₹40,000.
- Find employees who joined after 2024.
- Find employees belonging to the IT department.
- Update an employee's salary.
- Find customers from Chennai.

**Level 2 — SQL Aggregations**

Beginner – Intermediate

1. COUNT()
2. SUM()
3. AVG()
4. MIN()
5. MAX()
6. GROUP BY
7. HAVING
8. COUNT(DISTINCT)

**Practice tasks:**

- Find the total number of employees.
- Calculate the average salary of employees.
- Find the highest salary in each department.
- Calculate total revenue from orders.
- Find departments having more than 3 employees.
- Find the total sales for each product category.
- Find the average order value per customer.

**Level 3 — SQL Joins**

Intermediate

1. INNER JOIN
2. LEFT JOIN
3. RIGHT JOIN
4. CROSS JOIN
5. SELF JOIN
6. Multiple table joins
7. Joining with multiple conditions

**Practice tasks:**

- Display employee names with department names.
- Display customer names with their orders.
- Find all customers, including those without orders.
- Display product names and their order quantities.
- Display employee names alongside their manager names.
- Generate a report containing customer, employee, order and product details.

**Level 4 — Subqueries**

Intermediate

1. Single-row subqueries
2. Multiple-row subqueries
3. Correlated subqueries
4. EXISTS and NOT EXISTS
5. IN and NOT IN
6. Scalar subqueries
7. Derived tables

**Practice tasks:**

- Find employees earning more than the company's average salary.
- Find employees earning more than their department's average salary.
- Find the second-highest salary.
- Find customers who have placed at least one order.
- Find customers who have never placed an order.
- Find products whose price is higher than the average product price.
- Find departments with no employees.

**Level 5 — Window Functions / Ranking**

Intermediate – Advanced

1. ROW_NUMBER()
2. RANK()
3. DENSE_RANK()
4. PARTITION BY
5. ORDER BY inside OVER()
6. LAG()
7. LEAD()
8. SUM() OVER()
9. AVG() OVER()

**Practice tasks:**

- Find the highest-paid employee in each department.
- Find the top 3 highest-paid employees in each department.
- Rank employees based on salary.
- Find employees with the same salary and compare their ranks.
- Find the second-highest salary in each department.
- Calculate running monthly sales.
- Compare this month's revenue with the previous month.

**Level 6 — Advanced SQL**

Advanced

1. CTE (WITH clause)
2. CASE WHEN
3. UNION and UNION ALL
4. Date functions
5. String functions
6. Transactions
7. COMMIT and ROLLBACK
8. Indexes
9. EXPLAIN
10. Views

**Practice tasks:**

- Categorize employees into Low, Medium and High salary groups.
- Find monthly sales using date functions.
- Combine customer lists from two different sources.
- Calculate department-wise salary percentages.
- Create a transaction for order creation and stock deduction.
- Analyze slow queries using EXPLAIN.
- Create a view for monthly sales reports.

**Level 7 — Production SQL**

Real-world

1. SQL injection prevention.
2. Prepared statements.
3. Database normalization.
4. Foreign key constraints.
5. Deadlocks.
6. Transaction isolation.
7. Index optimization.
8. Pagination.
9. Connection pooling.
10. Safe schema migrations.

## **5. Node.js + Express.js API requirements**

Now we'll connect SQL with the backend.

| Method | Endpoint                              | Purpose                  |
| ------ | ------------------------------------- | ------------------------ |
| GET    | `/api/employees`                      | Get employees            |
| POST   | `/api/employees`                      | Create employee          |
| PUT    | `/api/employees/:id`                  | Update employee          |
| DELETE | `/api/employees/:id`                  | Delete employee          |
| GET    | `/api/departments`                    | Get departments          |
| GET    | `/api/employees/analytics/salary`     | Salary aggregation       |
| GET    | `/api/employees/analytics/ranking`    | Employee ranking         |
| GET    | `/api/customers/inactive`             | Customers without orders |
| GET    | `/api/orders/analytics/monthly`       | Monthly revenue          |
| GET    | `/api/products/analytics/top-selling` | Top-selling products     |
| GET    | `/api/reports/employee-sales`         | Multi-table join report  |

**Example:**

When you call:

```
GET /api/employees/analytics/ranking
```

The backend should execute a MySQL window-function query and return:

```
{
  "success": true,
  "data": [
    {
      "employeeName": "Arun",
      "department": "IT",
      "salary": 75000,
      "rank": 1
    },
    {
      "employeeName": "Priya",
      "department": "IT",
      "salary": 65000,
      "rank": 2
    }
  ]
}
```

This is how you connect SQL knowledge to actual backend development.

## **6. Recommended folder structure**

```
sales-analytics/
│
├── config/
│   └── db.js
│
├── controllers/
│   ├── employee.controller.js
│   ├── customer.controller.js
│   ├── order.controller.js
│   └── analytics.controller.js
│
├── services/
│   ├── employee.service.js
│   ├── order.service.js
│   └── analytics.service.js
│
├── routes/
│   ├── employee.routes.js
│   ├── customer.routes.js
│   ├── order.routes.js
│   └── analytics.routes.js
│
├── middlewares/
│   └── error.middleware.js
│
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── queries.sql
│
├── app.js
├── server.js
├── .env
└── package.json
```

**Technologies:**

```
npm install express mysql2 dotenv
npm install --save-dev nodemon
```

Use `mysql2/promise` for asynchronous queries and parameterized SQL.

## **7. Seven-day implementation plan**

| Day | Implementation                  | SQL coverage                   |
| --- | ------------------------------- | ------------------------------ |
| 1   | Database and tables             | Fundamentals, constraints      |
| 2   | Employee CRUD APIs              | SELECT, INSERT, UPDATE, DELETE |
| 3   | Employee and department reports | Joins                          |
| 4   | Sales and employee analytics    | Aggregations                   |
| 5   | Advanced employee queries       | Subqueries, EXISTS             |
| 6   | Ranking and monthly analytics   | Window functions, CTEs         |
| 7   | Transactions and optimization   | Indexes, EXPLAIN, security     |

## **8. How I want you to approach this project**

One important rule: **Don't write every SQL query inside Node.js immediately.**

First, solve the SQL query directly in MySQL Workbench.

Then integrate the working query into your Express service.

For example:

1. **Step 1 — Understand the requirement**

   Find employees whose salaries are above the company average.

2. **Step 2 — Write SQL**
   ```
   SELECT employee_name, salary
   FROM employees
   WHERE salary > (
       SELECT AVG(salary)
       FROM employees
   );
   ```
3. **Step 3 — Execute in MySQL Workbench**

   Verify the returned records.

4. **Step 4 — Integrate with Express**

   Execute the parameterized query using mysql2.

5. **Step 5 — Test through Postman**

   Verify the endpoint and JSON response.

# **Let's start — Day 1**

I suggest we develop this interactively, just like your interview preparation.

Day 1 · Task 1

**Your first assignment: Create the database and department table.**

Requirements:

1. Create a database called `sales_analytics`.
2. Create a table called `departments`.
3. Add `department_id` as the primary key with auto-increment.
4. Add `department_name` as VARCHAR(100) and UNIQUE.
5. Add `location` as VARCHAR(100).
6. Insert these five departments:

| Department ID | Department | Location  |
| ------------- | ---------- | --------- |
| 1             | IT         | Chennai   |
| 2             | HR         | Bangalore |
| 3             | Sales      | Chennai   |
| 4             | Finance    | Hyderabad |
| 5             | Marketing  | Bangalore |

**Your challenge:** Write the SQL queries yourself.

**Write your Day 1 SQL solution**

CREATE DATABASE sales_analytics;\<br>\<br>USE sales_analytics;\<br>\<br>-- Write your CREATE TABLE query here\<br>\<br>-- Insert the five departments here

Submit my SQL solution

I'll review your SQL, give you a score out of 10, identify mistakes and explain production-level improvements.

**Our goal:** By the end of this mini project, you should be able to solve SQL interview questions independently and integrate those queries into real Node.js backend APIs.
