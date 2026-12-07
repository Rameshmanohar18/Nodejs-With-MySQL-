-- ============================================================================
-- Sales & Employee Analytics API — V2 SQL Queries (Modules 1-3 + Analytics)
-- ============================================================================

USE sales_analytics;

-- 1. Module 1: Organization-level usage summary (Multi-tenant isolation)
SELECT
  o.organization_id,
  o.organization_name,
  o.status,
  (SELECT COUNT(*) FROM employees e WHERE e.organization_id = o.organization_id AND e.deleted_at IS NULL) AS employees_count,
  (SELECT COUNT(*) FROM customers c WHERE c.organization_id = o.organization_id AND c.deleted_at IS NULL) AS customers_count,
  (SELECT COUNT(*) FROM orders ord WHERE ord.organization_id = o.organization_id AND ord.deleted_at IS NULL) AS orders_count,
  (SELECT COALESCE(SUM(ord.total_amount), 0) FROM orders ord WHERE ord.organization_id = o.organization_id AND ord.status <> 'cancelled' AND ord.deleted_at IS NULL) AS net_revenue
FROM organizations o;

-- 2. Module 2: Employees with no assigned department & multi-level Recursive CTE hierarchy
SELECT employee_id, employee_name, email, status
FROM employees
WHERE organization_id = 1 AND department_id IS NULL AND deleted_at IS NULL;

WITH RECURSIVE org_hierarchy AS (
  SELECT
    e.employee_id, e.employee_name, e.manager_id, e.department_id, 0 AS depth,
    CAST(e.employee_name AS CHAR(500)) AS reporting_path
  FROM employees e
  WHERE e.organization_id = 1 AND e.manager_id IS NULL AND e.deleted_at IS NULL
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

-- 3. Module 2: Salary revision history with LAG / LEAD
SELECT
  sh.employee_id,
  e.employee_name,
  sh.old_salary,
  sh.new_salary,
  ROUND(sh.new_salary - COALESCE(sh.old_salary, 0), 2) AS raise_amount,
  LEAD(sh.new_salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date ASC) AS next_salary,
  sh.effective_date,
  sh.change_reason
FROM employee_salary_history sh
INNER JOIN employees e ON sh.employee_id = e.employee_id
WHERE sh.organization_id = 1
ORDER BY sh.employee_id, sh.effective_date DESC;

-- 4. Module 2: Attendance conditional aggregation summary per employee
SELECT
  e.employee_id,
  e.employee_name,
  COUNT(a.attendance_id) AS total_records,
  SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_days,
  SUM(CASE WHEN a.status = 'half_day' THEN 1 ELSE 0 END) AS half_days,
  SUM(CASE WHEN a.status = 'leave' THEN 1 ELSE 0 END) AS leave_days,
  SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days
FROM employees e
LEFT JOIN employee_attendance a ON e.employee_id = a.employee_id
WHERE e.organization_id = 1 AND e.deleted_at IS NULL
GROUP BY e.employee_id, e.employee_name;

-- 5. Module 3: CRM Customer Segmentation & Purchase Frequency (LAG)
WITH customer_stats AS (
  SELECT
    c.customer_id,
    c.customer_name,
    c.city,
    COUNT(o.order_id) AS order_count,
    COALESCE(SUM(o.total_amount), 0) AS lifetime_value,
    MAX(o.order_date) AS last_order_date
  FROM customers c
  LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.status <> 'cancelled' AND o.deleted_at IS NULL
  WHERE c.organization_id = 1 AND c.deleted_at IS NULL
  GROUP BY c.customer_id, c.customer_name, c.city
)
SELECT
  *,
  CASE
    WHEN lifetime_value >= 150000 THEN 'VIP'
    WHEN lifetime_value >= 75000 THEN 'High Value'
    WHEN order_count >= 1 THEN 'Regular'
    ELSE 'Prospect / Inactive'
  END AS value_segment
FROM customer_stats
ORDER BY lifetime_value DESC;

-- 6. Module 3: Lead Conversion Funnel & Acquisition Rate
SELECT
  COUNT(*) AS total_leads,
  SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted_leads,
  ROUND(SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0), 2) AS conversion_rate_pct
FROM leads
WHERE organization_id = 1;
