-- ============================================================================
-- Sales & Employee Analytics API — SQL Interview & Production Queries
-- Covers all 8 modules & SQL topics from flow.md (Fundamentals -> Recursive CTE)
-- ============================================================================

USE sales_analytics;

-- 1. Recursive CTE: Full employee reporting hierarchy
WITH RECURSIVE org_hierarchy AS (
  SELECT
    e.employee_id,
    e.employee_name,
    e.manager_id,
    e.department_id,
    0 AS depth,
    CAST(e.employee_name AS CHAR(500)) AS reporting_path
  FROM employees e
  WHERE e.manager_id IS NULL AND e.deleted_at IS NULL

  UNION ALL

  SELECT
    sub.employee_id,
    sub.employee_name,
    sub.manager_id,
    sub.department_id,
    oh.depth + 1 AS depth,
    CONCAT(oh.reporting_path, ' -> ', sub.employee_name) AS reporting_path
  FROM employees sub
  INNER JOIN org_hierarchy oh ON sub.manager_id = oh.employee_id
  WHERE sub.deleted_at IS NULL
)
SELECT
  oh.employee_id,
  oh.employee_name,
  d.department_name,
  oh.depth,
  oh.reporting_path
FROM org_hierarchy oh
INNER JOIN departments d ON oh.department_id = d.department_id
ORDER BY oh.reporting_path;

-- 2. Module 3: Customer lifetime spending, repeat buyers & ranking
SELECT
  c.customer_id,
  c.customer_name,
  c.city,
  COUNT(o.order_id) AS total_orders,
  COALESCE(SUM(o.total_amount), 0.00) AS lifetime_spend,
  DENSE_RANK() OVER (ORDER BY COALESCE(SUM(o.total_amount), 0.00) DESC) AS spend_rank
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
WHERE c.deleted_at IS NULL
GROUP BY c.customer_id, c.customer_name, c.city
ORDER BY spend_rank ASC;

-- 3. Module 4: Low-stock and never-sold products
SELECT p.product_id, p.product_name, c.category_name, p.stock_quantity, p.reorder_level
FROM products p
INNER JOIN categories c ON p.category_id = c.category_id
WHERE p.stock_quantity <= p.reorder_level AND p.deleted_at IS NULL;

SELECT p.product_id, p.product_name, p.sku, p.price
FROM products p
WHERE p.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.product_id);

-- 4. Module 6: Unpaid orders (no successful payment recorded)
SELECT
  o.order_id,
  o.order_number,
  c.customer_name,
  o.total_amount,
  o.status AS order_status
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
WHERE o.status <> 'cancelled'
  AND o.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM payments p
    WHERE p.order_id = o.order_id AND p.status = 'success'
  );

-- 5. Module 7: Employee target vs actual monthly performance + MoM LAG()
WITH monthly_emp_sales AS (
  SELECT
    e.employee_id,
    e.employee_name,
    d.department_name,
    DATE_FORMAT(o.order_date, '%Y-%m') AS sales_month,
    SUM(o.total_amount) AS actual_sales
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
  INNER JOIN orders o ON e.employee_id = o.employee_id
  WHERE o.status <> 'cancelled' AND o.deleted_at IS NULL AND e.deleted_at IS NULL
  GROUP BY e.employee_id, e.employee_name, d.department_name, DATE_FORMAT(o.order_date, '%Y-%m')
)
SELECT
  m.employee_id,
  m.employee_name,
  m.department_name,
  m.sales_month,
  m.actual_sales,
  COALESCE(t.target_amount, 0.00) AS target_amount,
  ROUND(m.actual_sales - COALESCE(t.target_amount, 0.00), 2) AS variance,
  CASE
    WHEN t.target_amount IS NOT NULL AND m.actual_sales >= t.target_amount THEN 'Achieved'
    WHEN t.target_amount IS NOT NULL THEN 'Missed'
    ELSE 'No Target'
  END AS target_status,
  LAG(m.actual_sales) OVER (PARTITION BY m.employee_id ORDER BY m.sales_month) AS prev_month_sales
FROM monthly_emp_sales m
LEFT JOIN employee_targets t
  ON m.employee_id = t.employee_id AND m.sales_month = t.target_month
ORDER BY m.sales_month DESC, m.actual_sales DESC;
