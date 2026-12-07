-- ============================================================================
-- 50 SQL Practice Queries — Sales & Employee Analytics (MySQL 8.0+)
-- Covers: Fundamentals, Aggregations, Joins, Subqueries, Window Functions,
--         CTEs, Recursive CTEs, HR, CRM, Inventory, Payments & EXPLAIN
-- Open in MySQL Workbench and run individual queries with Ctrl + Enter.
-- ============================================================================

USE sales_analytics;

-- ============================================================================
-- PART 1: SQL FUNDAMENTALS (Queries 1 - 8)
-- ============================================================================

-- Q1. Retrieve all active employees in Organization 1
SELECT employee_id, employee_name, email, salary, joining_date, status
FROM employees
WHERE organization_id = 1 AND status = 'active' AND deleted_at IS NULL;

-- Q2. List distinct customer cities in Organization 1
SELECT DISTINCT city
FROM customers
WHERE organization_id = 1 AND deleted_at IS NULL
ORDER BY city ASC;

-- Q3. Find employees earning more than 50,000
SELECT employee_id, employee_name, salary
FROM employees
WHERE organization_id = 1 AND salary > 50000 AND deleted_at IS NULL
ORDER BY salary DESC;

-- Q4. Find employees earning BETWEEN 45,000 and 70,000
SELECT employee_id, employee_name, salary
FROM employees
WHERE organization_id = 1 AND salary BETWEEN 45000 AND 70000 AND deleted_at IS NULL
ORDER BY salary ASC;

-- Q5. Find customers located in Chennai or Bangalore using IN
SELECT customer_id, customer_name, city, segment
FROM customers
WHERE organization_id = 1 AND city IN ('Chennai', 'Bangalore') AND deleted_at IS NULL;

-- Q6. Search employees whose name starts with 'A' or 'P' using LIKE
SELECT employee_id, employee_name, email
FROM employees
WHERE organization_id = 1
  AND (employee_name LIKE 'A%' OR employee_name LIKE 'P%')
  AND deleted_at IS NULL;

-- Q7. Handle NULLs: find employees with no manager or no department using IS NULL & COALESCE
SELECT
  employee_id,
  employee_name,
  COALESCE(CAST(department_id AS CHAR), 'Unassigned Department') AS dept_status,
  COALESCE(CAST(manager_id AS CHAR), 'Top-Level Head') AS manager_status
FROM employees
WHERE organization_id = 1
  AND (manager_id IS NULL OR department_id IS NULL)
  AND deleted_at IS NULL;

-- Q8. Pagination: get page 2 of employees sorted by salary DESC (5 rows per page)
SELECT employee_id, employee_name, salary
FROM employees
WHERE organization_id = 1 AND deleted_at IS NULL
ORDER BY salary DESC, employee_id ASC
LIMIT 5 OFFSET 5;


-- ============================================================================
-- PART 2: AGGREGATIONS & GROUPING (Queries 9 - 16)
-- ============================================================================

-- Q9. Company-wide employee salary summary
SELECT
  COUNT(*) AS total_employees,
  SUM(salary) AS total_payroll,
  ROUND(AVG(salary), 2) AS average_salary,
  MIN(salary) AS lowest_salary,
  MAX(salary) AS highest_salary
FROM employees
WHERE organization_id = 1 AND deleted_at IS NULL;

-- Q10. Department-wise headcount, average salary, and highest salary
SELECT
  d.department_name,
  COUNT(e.employee_id) AS headcount,
  COALESCE(ROUND(AVG(e.salary), 2), 0) AS avg_salary,
  COALESCE(MAX(e.salary), 0) AS max_salary
FROM departments d
LEFT JOIN employees e
  ON d.department_id = e.department_id
  AND e.organization_id = d.organization_id
  AND e.deleted_at IS NULL
WHERE d.organization_id = 1
GROUP BY d.department_id, d.department_name
ORDER BY avg_salary DESC;

-- Q11. Find departments having more than 2 employees (HAVING)
SELECT d.department_name, COUNT(e.employee_id) AS employee_count
FROM departments d
INNER JOIN employees e ON d.department_id = e.department_id
WHERE d.organization_id = 1 AND e.deleted_at IS NULL
GROUP BY d.department_id, d.department_name
HAVING COUNT(e.employee_id) > 2;

-- Q12. Total units sold and gross sales per product category
SELECT
  cat.category_name,
  COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
  COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total_sales
FROM categories cat
LEFT JOIN products p ON cat.category_id = p.category_id AND p.deleted_at IS NULL
LEFT JOIN order_items oi ON p.product_id = oi.product_id
LEFT JOIN orders o ON oi.order_id = o.order_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
WHERE cat.organization_id = 1
GROUP BY cat.category_id, cat.category_name
ORDER BY total_sales DESC;

-- Q13. Order count, total spend, and average order value per customer
SELECT
  c.customer_name,
  COUNT(o.order_id) AS order_count,
  COALESCE(SUM(o.total_amount), 0) AS total_spend,
  COALESCE(ROUND(AVG(o.total_amount), 2), 0) AS avg_order_value
FROM customers c
LEFT JOIN orders o
  ON c.customer_id = o.customer_id
  AND o.status <> 'cancelled'
  AND o.deleted_at IS NULL
WHERE c.organization_id = 1 AND c.deleted_at IS NULL
GROUP BY c.customer_id, c.customer_name
ORDER BY total_spend DESC;

-- Q14. Conditional aggregation: attendance summary per employee
SELECT
  e.employee_name,
  COUNT(a.attendance_id) AS logged_days,
  SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_days,
  SUM(CASE WHEN a.status = 'half_day' THEN 1 ELSE 0 END) AS half_days,
  SUM(CASE WHEN a.status = 'leave' THEN 1 ELSE 0 END) AS leave_days,
  SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days
FROM employees e
LEFT JOIN employee_attendance a ON e.employee_id = a.employee_id
WHERE e.organization_id = 1 AND e.deleted_at IS NULL
GROUP BY e.employee_id, e.employee_name
ORDER BY e.employee_id;

-- Q15. Payment collection breakdown by payment method and status
SELECT
  payment_method,
  status,
  COUNT(*) AS txn_count,
  SUM(amount) AS total_amount
FROM payments
WHERE organization_id = 1
GROUP BY payment_method, status
ORDER BY payment_method, status;

-- Q16. Multi-tenant summary across all organizations
SELECT
  o.organization_id,
  o.organization_name,
  COUNT(DISTINCT e.employee_id) AS employees,
  COUNT(DISTINCT c.customer_id) AS customers,
  COUNT(DISTINCT ord.order_id) AS orders,
  COALESCE(SUM(CASE WHEN ord.status <> 'cancelled' THEN ord.total_amount ELSE 0 END), 0) AS net_revenue
FROM organizations o
LEFT JOIN employees e ON o.organization_id = e.organization_id AND e.deleted_at IS NULL
LEFT JOIN customers c ON o.organization_id = c.organization_id AND c.deleted_at IS NULL
LEFT JOIN orders ord ON o.organization_id = ord.organization_id AND ord.deleted_at IS NULL
GROUP BY o.organization_id, o.organization_name;


-- ============================================================================
-- PART 3: SQL JOINS (Queries 17 - 24)
-- ============================================================================

-- Q17. INNER JOIN: display employee names with their department and location
SELECT e.employee_name, d.department_name, d.location, e.salary
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
WHERE e.organization_id = 1 AND e.deleted_at IS NULL;

-- Q18. LEFT JOIN: show all departments including empty departments (Marketing)
SELECT d.department_name, d.location, COUNT(e.employee_id) AS emp_count
FROM departments d
LEFT JOIN employees e ON d.department_id = e.department_id AND e.deleted_at IS NULL
WHERE d.organization_id = 1
GROUP BY d.department_id, d.department_name, d.location;

-- Q19. SELF JOIN: show each employee alongside their manager's name
SELECT
  e.employee_name AS employee,
  COALESCE(m.employee_name, 'No Manager (Head)') AS manager
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.employee_id
WHERE e.organization_id = 1 AND e.deleted_at IS NULL
ORDER BY manager, e.employee_name;

-- Q20. LEFT JOIN: find customers who have never placed an order
SELECT c.customer_id, c.customer_name, c.email, c.city
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.deleted_at IS NULL
WHERE c.organization_id = 1 AND c.deleted_at IS NULL AND o.order_id IS NULL;

-- Q21. LEFT JOIN: find products that have never been sold
SELECT p.product_id, p.product_name, p.sku, p.price, p.stock_quantity
FROM products p
LEFT JOIN order_items oi ON p.product_id = oi.product_id
WHERE p.organization_id = 1 AND p.deleted_at IS NULL AND oi.order_item_id IS NULL;

-- Q22. CROSS JOIN: generate every department x category combination
SELECT d.department_name, c.category_name
FROM departments d
CROSS JOIN categories c
WHERE d.organization_id = 1 AND c.organization_id = 1
ORDER BY d.department_name, c.category_name;

-- Q23. Multi-table JOIN report: customer, employee, department, order, product & category
SELECT
  o.order_number,
  DATE_FORMAT(o.order_date, '%Y-%m-%d') AS order_date,
  c.customer_name,
  e.employee_name AS handled_by,
  COALESCE(d.department_name, 'Unassigned') AS employee_dept,
  p.product_name,
  cat.category_name,
  oi.quantity,
  oi.unit_price,
  (oi.quantity * oi.unit_price) AS line_total
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
INNER JOIN employees e ON o.employee_id = e.employee_id
LEFT JOIN departments d ON e.department_id = d.department_id
INNER JOIN order_items oi ON o.order_id = oi.order_id
INNER JOIN products p ON oi.product_id = p.product_id
INNER JOIN categories cat ON p.category_id = cat.category_id
WHERE o.organization_id = 1 AND o.deleted_at IS NULL
ORDER BY o.order_date DESC, o.order_id DESC;

-- Q24. HR Department Transfer History Report (double LEFT JOIN on departments)
SELECT
  e.employee_name,
  COALESCE(od.department_name, 'Unassigned') AS from_department,
  COALESCE(nd.department_name, 'Unassigned') AS to_department,
  eh.notes,
  eh.created_at
FROM employee_employment_history eh
INNER JOIN employees e ON eh.employee_id = e.employee_id
LEFT JOIN departments od ON eh.old_department_id = od.department_id
LEFT JOIN departments nd ON eh.new_department_id = nd.department_id
WHERE eh.organization_id = 1 AND eh.event_type = 'DEPARTMENT_TRANSFER';


-- ============================================================================
-- PART 4: SUBQUERIES & SET OPERATIONS (Queries 25 - 32)
-- ============================================================================

-- Q25. Scalar subquery: employees earning above the company's average salary
SELECT employee_name, salary
FROM employees
WHERE organization_id = 1
  AND deleted_at IS NULL
  AND salary > (
    SELECT AVG(salary) FROM employees WHERE organization_id = 1 AND deleted_at IS NULL
  )
ORDER BY salary DESC;

-- Q26. Correlated subquery: employees earning above their own department's average
SELECT e.employee_name, d.department_name, e.salary
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
WHERE e.organization_id = 1
  AND e.deleted_at IS NULL
  AND e.salary > (
    SELECT AVG(e2.salary)
    FROM employees e2
    WHERE e2.department_id = e.department_id
      AND e2.organization_id = e.organization_id
      AND e2.deleted_at IS NULL
  )
ORDER BY d.department_name, e.salary DESC;

-- Q27. Find the second-highest salary in Organization 1
SELECT MAX(salary) AS second_highest_salary
FROM employees
WHERE organization_id = 1
  AND deleted_at IS NULL
  AND salary < (
    SELECT MAX(salary) FROM employees WHERE organization_id = 1 AND deleted_at IS NULL
  );

-- Q28. EXISTS: customers who have placed at least one completed order
SELECT c.customer_id, c.customer_name, c.city
FROM customers c
WHERE c.organization_id = 1
  AND c.deleted_at IS NULL
  AND EXISTS (
    SELECT 1 FROM orders o
    WHERE o.customer_id = c.customer_id
      AND o.status = 'completed'
      AND o.deleted_at IS NULL
  );

-- Q29. NOT EXISTS: departments with zero active employees
SELECT d.department_id, d.department_name, d.location
FROM departments d
WHERE d.organization_id = 1
  AND NOT EXISTS (
    SELECT 1 FROM employees e
    WHERE e.department_id = d.department_id
      AND e.deleted_at IS NULL
  );

-- Q30. NOT EXISTS: unpaid orders (no successful payment recorded)
SELECT o.order_id, o.order_number, c.customer_name, o.total_amount, o.status
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
WHERE o.organization_id = 1
  AND o.status <> 'cancelled'
  AND o.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM payments p
    WHERE p.order_id = o.order_id AND p.status = 'success'
  );

-- Q31. Derived table: find the city generating the highest total order revenue
SELECT city, total_city_revenue
FROM (
  SELECT c.city, SUM(o.total_amount) AS total_city_revenue
  FROM customers c
  INNER JOIN orders o ON c.customer_id = o.customer_id
  WHERE c.organization_id = 1 AND o.status <> 'cancelled' AND o.deleted_at IS NULL
  GROUP BY c.city
) city_sales
ORDER BY total_city_revenue DESC
LIMIT 1;

-- Q32. UNION ALL: unified CRM follow-up schedule across leads and customer interactions
SELECT 'lead' AS source_type, lead_name AS name, status, next_followup_at
FROM leads
WHERE organization_id = 1 AND next_followup_at IS NOT NULL
UNION ALL
SELECT 'customer' AS source_type, c.customer_name AS name, ci.interaction_type AS status, ci.next_followup_at
FROM customer_interactions ci
INNER JOIN customers c ON ci.customer_id = c.customer_id
WHERE ci.organization_id = 1 AND ci.next_followup_at IS NOT NULL
ORDER BY next_followup_at ASC;


-- ============================================================================
-- PART 5: WINDOW FUNCTIONS & ANALYTICS (Queries 33 - 40)
-- ============================================================================

-- Q33. Compare ROW_NUMBER(), RANK(), and DENSE_RANK() on department salaries
SELECT
  e.employee_name,
  d.department_name,
  e.salary,
  ROW_NUMBER() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC, e.employee_id ASC) AS row_num,
  RANK()       OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rank_num,
  DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS dense_rank_num
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
WHERE e.organization_id = 1 AND e.deleted_at IS NULL;

-- Q34. Top 2 highest-paid employees in each department
SELECT employee_name, department_name, salary, dept_rank
FROM (
  SELECT
    e.employee_name,
    d.department_name,
    e.salary,
    DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS dept_rank
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
  WHERE e.organization_id = 1 AND e.deleted_at IS NULL
) ranked
WHERE dept_rank <= 2;

-- Q35. Highest revenue-generating product in each category
SELECT category_name, product_name, total_revenue
FROM (
  SELECT
    cat.category_name,
    p.product_name,
    COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total_revenue,
    DENSE_RANK() OVER (
      PARTITION BY cat.category_id
      ORDER BY COALESCE(SUM(oi.quantity * oi.unit_price), 0) DESC
    ) AS cat_rank
  FROM categories cat
  INNER JOIN products p ON cat.category_id = p.category_id
  LEFT JOIN order_items oi ON p.product_id = oi.product_id
  LEFT JOIN orders o ON oi.order_id = o.order_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
  WHERE cat.organization_id = 1 AND p.deleted_at IS NULL
  GROUP BY cat.category_id, cat.category_name, p.product_id, p.product_name
) ranked_products
WHERE cat_rank = 1;

-- Q36. Running monthly revenue total (SUM OVER)
WITH monthly_totals AS (
  SELECT
    DATE_FORMAT(order_date, '%Y-%m') AS sales_month,
    SUM(total_amount) AS monthly_revenue
  FROM orders
  WHERE organization_id = 1 AND status <> 'cancelled' AND deleted_at IS NULL
  GROUP BY DATE_FORMAT(order_date, '%Y-%m')
)
SELECT
  sales_month,
  monthly_revenue,
  SUM(monthly_revenue) OVER (ORDER BY sales_month ASC) AS running_total_revenue
FROM monthly_totals
ORDER BY sales_month ASC;

-- Q37. Month-over-month revenue comparison & growth % using LAG()
WITH monthly_totals AS (
  SELECT
    DATE_FORMAT(order_date, '%Y-%m') AS sales_month,
    SUM(total_amount) AS monthly_revenue
  FROM orders
  WHERE organization_id = 1 AND status <> 'cancelled' AND deleted_at IS NULL
  GROUP BY DATE_FORMAT(order_date, '%Y-%m')
)
SELECT
  sales_month,
  monthly_revenue,
  LAG(monthly_revenue) OVER (ORDER BY sales_month ASC) AS prev_month_revenue,
  ROUND(monthly_revenue - COALESCE(LAG(monthly_revenue) OVER (ORDER BY sales_month ASC), 0), 2) AS mom_diff,
  ROUND(
    (monthly_revenue - LAG(monthly_revenue) OVER (ORDER BY sales_month ASC)) * 100.0
    / NULLIF(LAG(monthly_revenue) OVER (ORDER BY sales_month ASC), 0),
    2
  ) AS mom_growth_pct
FROM monthly_totals;

-- Q38. Employee salary revision progression using LEAD()
SELECT
  e.employee_name,
  sh.old_salary,
  sh.new_salary,
  ROUND(sh.new_salary - COALESCE(sh.old_salary, 0), 2) AS raise_amount,
  LEAD(sh.new_salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date ASC) AS next_salary,
  sh.effective_date,
  sh.change_reason
FROM employee_salary_history sh
INNER JOIN employees e ON sh.employee_id = e.employee_id
WHERE sh.organization_id = 1;

-- Q39. Department payroll share percentage of total company payroll
WITH dept_payroll AS (
  SELECT d.department_name, COALESCE(SUM(e.salary), 0) AS total_salary
  FROM departments d
  LEFT JOIN employees e ON d.department_id = e.department_id AND e.deleted_at IS NULL
  WHERE d.organization_id = 1
  GROUP BY d.department_id, d.department_name
)
SELECT
  department_name,
  total_salary,
  ROUND(total_salary * 100.0 / NULLIF(SUM(total_salary) OVER (), 0), 2) AS payroll_pct
FROM dept_payroll
ORDER BY payroll_pct DESC;

-- Q40. Customer purchase frequency: days between consecutive orders using LAG() & DATEDIFF()
WITH order_gaps AS (
  SELECT
    c.customer_name,
    o.order_number,
    o.order_date,
    LAG(o.order_date) OVER (PARTITION BY o.customer_id ORDER BY o.order_date ASC) AS prev_order_date,
    DATEDIFF(
      o.order_date,
      LAG(o.order_date) OVER (PARTITION BY o.customer_id ORDER BY o.order_date ASC)
    ) AS days_since_prev
  FROM orders o
  INNER JOIN customers c ON o.customer_id = c.customer_id
  WHERE o.organization_id = 1 AND o.status <> 'cancelled' AND o.deleted_at IS NULL
)
SELECT
  customer_name,
  COUNT(*) AS total_orders,
  ROUND(AVG(days_since_prev), 1) AS avg_days_between_orders,
  MAX(days_since_prev) AS longest_gap_days
FROM order_gaps
GROUP BY customer_name
ORDER BY total_orders DESC;


-- ============================================================================
-- PART 6: RECURSIVE CTEs, BI CHALLENGES & OPTIMIZATION (Queries 41 - 50)
-- ============================================================================

-- Q41. WITH RECURSIVE: full multi-level employee reporting hierarchy
WITH RECURSIVE org_hierarchy AS (
  SELECT
    employee_id, employee_name, manager_id, department_id, 0 AS depth,
    CAST(employee_name AS CHAR(500)) AS reporting_path
  FROM employees
  WHERE organization_id = 1 AND manager_id IS NULL AND deleted_at IS NULL
  UNION ALL
  SELECT
    sub.employee_id, sub.employee_name, sub.manager_id, sub.department_id, oh.depth + 1,
    CONCAT(oh.reporting_path, ' -> ', sub.employee_name)
  FROM employees sub
  INNER JOIN org_hierarchy oh ON sub.manager_id = oh.employee_id
  WHERE sub.organization_id = 1 AND sub.deleted_at IS NULL
)
SELECT oh.employee_id, oh.employee_name, COALESCE(d.department_name, 'Unassigned') AS department, oh.depth, oh.reporting_path
FROM org_hierarchy oh
LEFT JOIN departments d ON oh.department_id = d.department_id
ORDER BY oh.reporting_path;

-- Q42. Categorize employees into Low / Medium / High salary bands (CASE WHEN)
SELECT
  employee_name,
  salary,
  CASE
    WHEN salary >= 70000 THEN 'High'
    WHEN salary >= 50000 THEN 'Medium'
    ELSE 'Low'
  END AS salary_band
FROM employees
WHERE organization_id = 1 AND deleted_at IS NULL
ORDER BY salary DESC;

-- Q43. CRM Customer value segmentation (VIP / High Value / Regular / Prospect)
WITH customer_ltv AS (
  SELECT
    c.customer_id,
    c.customer_name,
    c.city,
    COUNT(o.order_id) AS order_count,
    COALESCE(SUM(o.total_amount), 0) AS lifetime_value
  FROM customers c
  LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
  WHERE c.organization_id = 1 AND c.deleted_at IS NULL
  GROUP BY c.customer_id, c.customer_name, c.city
)
SELECT
  customer_name,
  city,
  order_count,
  lifetime_value,
  CASE
    WHEN lifetime_value >= 150000 THEN 'VIP'
    WHEN lifetime_value >= 75000 THEN 'High Value'
    WHEN order_count >= 1 THEN 'Regular'
    ELSE 'Prospect'
  END AS value_tier
FROM customer_ltv
ORDER BY lifetime_value DESC;

-- Q44. CRM Lead conversion funnel & conversion rate % by lead source
SELECT
  source,
  COUNT(*) AS total_leads,
  SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted_leads,
  ROUND(SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0), 2) AS conversion_rate_pct,
  COALESCE(SUM(estimated_value), 0) AS total_pipeline_value
FROM leads
WHERE organization_id = 1
GROUP BY source
ORDER BY total_leads DESC;

-- Q45. CRM Churn / inactivity risk based on days since last order
SELECT
  c.customer_name,
  c.city,
  MAX(o.order_date) AS last_order_date,
  DATEDIFF(NOW(), MAX(o.order_date)) AS days_since_last_order,
  CASE
    WHEN MAX(o.order_date) IS NULL THEN 'Never Purchased'
    WHEN DATEDIFF(NOW(), MAX(o.order_date)) > 60 THEN 'At Risk / Churned'
    ELSE 'Active'
  END AS churn_status
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
WHERE c.organization_id = 1 AND c.deleted_at IS NULL
GROUP BY c.customer_id, c.customer_name, c.city
ORDER BY days_since_last_order DESC;

-- Q46. Employee monthly sales target vs actual performance & achievement %
SELECT
  e.employee_name,
  t.target_month,
  t.target_amount,
  COALESCE(SUM(o.total_amount), 0) AS actual_sales,
  ROUND(COALESCE(SUM(o.total_amount), 0) - t.target_amount, 2) AS variance,
  ROUND(COALESCE(SUM(o.total_amount), 0) * 100.0 / t.target_amount, 2) AS achievement_pct
FROM employee_targets t
INNER JOIN employees e ON t.employee_id = e.employee_id
LEFT JOIN orders o
  ON e.employee_id = o.employee_id
  AND o.organization_id = t.organization_id
  AND DATE_FORMAT(o.order_date, '%Y-%m') = t.target_month
  AND o.status <> 'cancelled'
  AND o.deleted_at IS NULL
WHERE t.organization_id = 1
GROUP BY t.target_id, e.employee_name, t.target_month, t.target_amount
ORDER BY t.target_month DESC, achievement_pct DESC;

-- Q47. Inventory health: low-stock products & product percentage contribution to total revenue
SELECT
  p.product_name,
  p.sku,
  p.stock_quantity,
  p.reorder_level,
  CASE WHEN p.stock_quantity <= p.reorder_level THEN 'LOW STOCK' ELSE 'OK' END AS stock_alert,
  COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS product_revenue,
  ROUND(
    COALESCE(SUM(oi.quantity * oi.unit_price), 0) * 100.0
    / NULLIF(SUM(COALESCE(SUM(oi.quantity * oi.unit_price), 0)) OVER (), 0),
    2
  ) AS revenue_share_pct
FROM products p
LEFT JOIN order_items oi ON p.product_id = oi.product_id
LEFT JOIN orders o ON oi.order_id = o.order_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
WHERE p.organization_id = 1 AND p.deleted_at IS NULL
GROUP BY p.product_id, p.product_name, p.sku, p.stock_quantity, p.reorder_level
ORDER BY product_revenue DESC;

-- Q48. Calculate the median employee salary in Organization 1
WITH ordered_salaries AS (
  SELECT
    salary,
    ROW_NUMBER() OVER (ORDER BY salary ASC) AS rn,
    COUNT(*) OVER () AS total_rows
  FROM employees
  WHERE organization_id = 1 AND deleted_at IS NULL
)
SELECT ROUND(AVG(salary), 2) AS median_salary
FROM ordered_salaries
WHERE rn IN (FLOOR((total_rows + 1) / 2), CEIL((total_rows + 1) / 2));

-- Q49. Query pre-built SQL Views (monthly_sales_report & employee_performance_summary)
SELECT * FROM monthly_sales_report WHERE organization_id = 1 ORDER BY sales_month ASC;
SELECT * FROM employee_performance_summary WHERE organization_id = 1 ORDER BY actual_sales DESC;

-- Q50. Analyze composite tenant index usage with EXPLAIN
EXPLAIN
SELECT employee_id, employee_name, salary
FROM employees
WHERE organization_id = 1 AND department_id = 1 AND salary > 50000;
