-- ============================================================================
-- Sales & Employee Analytics System — SQL Interview Practice Queries (Levels 1-7)
-- Covers every practice task outlined in Readme.md
-- ============================================================================

USE sales_analytics;

-- ============================================================================
-- LEVEL 1 — SQL FUNDAMENTALS
-- ============================================================================

-- 1. Retrieve all employees
SELECT * FROM employees;

-- 2. Find employees earning more than 40,000
SELECT employee_id, employee_name, salary
FROM employees
WHERE salary > 40000
ORDER BY salary DESC;

-- 3. Find employees who joined after 2024
SELECT employee_id, employee_name, joining_date
FROM employees
WHERE joining_date > '2024-12-31'
ORDER BY joining_date;

-- 4. Find employees belonging to the IT department
SELECT e.employee_id, e.employee_name, e.salary, d.department_name
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
WHERE d.department_name = 'IT';

-- 5. Update an employee's salary (wrapped safely in a transaction example)
-- UPDATE employees SET salary = 50000.00 WHERE employee_id = 4;

-- 6. Find customers from Chennai
SELECT customer_id, customer_name, email, city
FROM customers
WHERE city = 'Chennai';

-- 7. NULL handling with IS NULL and COALESCE (top-level managers)
SELECT employee_name, COALESCE(CAST(manager_id AS CHAR), 'No Manager (Head)') AS manager_ref
FROM employees
WHERE manager_id IS NULL;


-- ============================================================================
-- LEVEL 2 — SQL AGGREGATIONS
-- ============================================================================

-- 1. Find the total number of employees
SELECT COUNT(*) AS total_employees FROM employees;

-- 2. Calculate the average salary of employees
SELECT ROUND(AVG(salary), 2) AS avg_salary FROM employees;

-- 3. Find the highest salary in each department
SELECT d.department_name, MAX(e.salary) AS highest_salary
FROM departments d
LEFT JOIN employees e ON d.department_id = e.department_id
GROUP BY d.department_id, d.department_name;

-- 4. Calculate total revenue from non-cancelled orders
SELECT COALESCE(SUM(total_amount), 0) AS total_revenue
FROM orders
WHERE status <> 'cancelled';

-- 5. Find departments having more than 3 employees
SELECT d.department_name, COUNT(e.employee_id) AS employee_count
FROM departments d
INNER JOIN employees e ON d.department_id = e.department_id
GROUP BY d.department_id, d.department_name
HAVING COUNT(e.employee_id) > 3;

-- 6. Find the total sales for each product category
SELECT
  p.category,
  SUM(oi.quantity) AS total_units_sold,
  SUM(oi.quantity * oi.unit_price) AS total_sales
FROM products p
INNER JOIN order_items oi ON p.product_id = oi.product_id
INNER JOIN orders o ON oi.order_id = o.order_id
WHERE o.status <> 'cancelled'
GROUP BY p.category
ORDER BY total_sales DESC;

-- 7. Find the average order value per customer
SELECT
  c.customer_name,
  COUNT(o.order_id) AS order_count,
  ROUND(AVG(o.total_amount), 2) AS avg_order_value
FROM customers c
INNER JOIN orders o ON c.customer_id = o.customer_id
WHERE o.status <> 'cancelled'
GROUP BY c.customer_id, c.customer_name
ORDER BY avg_order_value DESC;


-- ============================================================================
-- LEVEL 3 — SQL JOINS
-- ============================================================================

-- 1. Display employee names with department names (INNER JOIN)
SELECT e.employee_name, d.department_name, d.location
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id;

-- 2. Display customer names with their orders
SELECT c.customer_name, o.order_id, o.order_date, o.total_amount, o.status
FROM customers c
INNER JOIN orders o ON c.customer_id = o.customer_id;

-- 3. Find all customers, including those without orders (LEFT JOIN)
SELECT c.customer_id, c.customer_name, c.city, o.order_id, o.total_amount
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id
ORDER BY c.customer_id;

-- 4. Display product names and their order quantities (LEFT JOIN)
SELECT p.product_name, p.category, COALESCE(SUM(oi.quantity), 0) AS total_ordered_qty
FROM products p
LEFT JOIN order_items oi ON p.product_id = oi.product_id
GROUP BY p.product_id, p.product_name, p.category;

-- 5. Display employee names alongside their manager names (SELF JOIN)
SELECT
  e.employee_name AS employee,
  COALESCE(m.employee_name, 'Top Level') AS manager
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.employee_id;

-- 6. Multi-table report: customer, employee, order, and product details
SELECT
  o.order_id,
  o.order_date,
  c.customer_name,
  c.city AS customer_city,
  e.employee_name AS handled_by,
  d.department_name AS employee_dept,
  p.product_name,
  p.category,
  oi.quantity,
  oi.unit_price,
  (oi.quantity * oi.unit_price) AS line_total
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
INNER JOIN employees e ON o.employee_id = e.employee_id
INNER JOIN departments d ON e.department_id = d.department_id
INNER JOIN order_items oi ON o.order_id = oi.order_id
INNER JOIN products p ON oi.product_id = p.product_id
ORDER BY o.order_date DESC, o.order_id;


-- ============================================================================
-- LEVEL 4 — SUBQUERIES
-- ============================================================================

-- 1. Employees earning more than the company's average salary (Scalar subquery)
SELECT employee_name, salary
FROM employees
WHERE salary > (SELECT AVG(salary) FROM employees)
ORDER BY salary DESC;

-- 2. Employees earning more than their department's average salary (Correlated subquery)
SELECT e.employee_name, e.department_id, e.salary
FROM employees e
WHERE e.salary > (
  SELECT AVG(e2.salary)
  FROM employees e2
  WHERE e2.department_id = e.department_id
);

-- 3. Find the second-highest salary
SELECT MAX(salary) AS second_highest_salary
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);

-- 4. Customers who have placed at least one order (EXISTS)
SELECT c.customer_id, c.customer_name
FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
);

-- 5. Customers who have never placed an order (NOT EXISTS)
SELECT c.customer_id, c.customer_name, c.email, c.city
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
);

-- 6. Products whose price is higher than the average product price
SELECT product_name, category, price
FROM products
WHERE price > (SELECT AVG(price) FROM products);

-- 7. Departments with no employees (NOT EXISTS)
SELECT d.department_id, d.department_name, d.location
FROM departments d
WHERE NOT EXISTS (
  SELECT 1 FROM employees e WHERE e.department_id = d.department_id
);


-- ============================================================================
-- LEVEL 5 — WINDOW FUNCTIONS / RANKING
-- ============================================================================

-- 1. Highest-paid employee in each department
SELECT employee_name, department_name, salary
FROM (
  SELECT
    e.employee_name,
    d.department_name,
    e.salary,
    DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
) ranked
WHERE rnk = 1;

-- 2. Top 3 highest-paid employees in each department
SELECT employee_name, department_name, salary, dept_rank
FROM (
  SELECT
    e.employee_name,
    d.department_name,
    e.salary,
    DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS dept_rank
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
) ranked
WHERE dept_rank <= 3;

-- 3. Compare ROW_NUMBER(), RANK(), and DENSE_RANK() for ties (Priya & Karthik both earn 65000)
SELECT
  e.employee_name,
  d.department_name,
  e.salary,
  ROW_NUMBER() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS row_num,
  RANK()       OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rank_num,
  DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS dense_rank_num
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id;

-- 4. Second-highest salary in each department
SELECT department_name, employee_name, salary
FROM (
  SELECT
    d.department_name,
    e.employee_name,
    e.salary,
    DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
) t
WHERE rnk = 2;

-- 5. Running monthly sales and month-over-month comparison using LAG()
WITH monthly_totals AS (
  SELECT
    DATE_FORMAT(order_date, '%Y-%m') AS month,
    SUM(total_amount) AS monthly_revenue
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY DATE_FORMAT(order_date, '%Y-%m')
)
SELECT
  month,
  monthly_revenue,
  SUM(monthly_revenue) OVER (ORDER BY month) AS running_total_revenue,
  LAG(monthly_revenue) OVER (ORDER BY month) AS previous_month_revenue,
  monthly_revenue - COALESCE(LAG(monthly_revenue) OVER (ORDER BY month), 0) AS mom_change
FROM monthly_totals
ORDER BY month;


-- ============================================================================
-- LEVEL 6 — ADVANCED SQL (CTE, CASE WHEN, UNION, DATE/STRING, EXPLAIN, VIEWS)
-- ============================================================================

-- 1. Categorize employees into Low, Medium, High salary bands (CASE WHEN)
SELECT
  employee_name,
  salary,
  CASE
    WHEN salary >= 70000 THEN 'High'
    WHEN salary >= 50000 THEN 'Medium'
    ELSE 'Low'
  END AS salary_band
FROM employees
ORDER BY salary DESC;

-- 2. Department-wise salary share percentage (CTE + Window SUM)
WITH dept_totals AS (
  SELECT
    d.department_name,
    SUM(e.salary) AS dept_salary_total
  FROM departments d
  INNER JOIN employees e ON d.department_id = e.department_id
  GROUP BY d.department_id, d.department_name
)
SELECT
  department_name,
  dept_salary_total,
  ROUND(dept_salary_total * 100.0 / SUM(dept_salary_total) OVER (), 2) AS salary_pct
FROM dept_totals
ORDER BY salary_pct DESC;

-- 3. Combine active employees and Chennai customers into a unified directory (UNION ALL)
SELECT employee_name AS name, email, 'Employee' AS contact_type
FROM employees
WHERE status = 'active'
UNION ALL
SELECT customer_name AS name, email, 'Customer (Chennai)' AS contact_type
FROM customers
WHERE city = 'Chennai';

-- 4. Analyze query execution plan with EXPLAIN
EXPLAIN
SELECT e.employee_name, d.department_name, e.salary
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
WHERE e.department_id = 1 AND e.salary > 50000;

-- 5. Query the pre-defined monthly_sales_report View
SELECT * FROM monthly_sales_report ORDER BY sales_month;
