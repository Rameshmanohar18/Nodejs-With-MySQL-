-- Deterministic seed data for Sales & Employee Analytics System

USE sales_analytics;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE order_items;
TRUNCATE TABLE orders;
TRUNCATE TABLE products;
TRUNCATE TABLE customers;
TRUNCATE TABLE employees;
TRUNCATE TABLE departments;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Departments (Matches Day 1 assignment + covers department with 0 employees: Marketing)
INSERT INTO departments (department_id, department_name, location) VALUES
  (1, 'IT', 'Chennai'),
  (2, 'HR', 'Bangalore'),
  (3, 'Sales', 'Chennai'),
  (4, 'Finance', 'Hyderabad'),
  (5, 'Marketing', 'Bangalore');

-- 2. Employees (Includes managers, subordinates, varied salaries, ties for RANK vs DENSE_RANK, joining dates before/after 2024)
-- Department 1 (IT) has 4 employees; Department 3 (Sales) has 4 employees; Marketing has 0 employees (for empty department subquery).
INSERT INTO employees (employee_id, employee_name, email, salary, department_id, manager_id, joining_date, status) VALUES
  (1,  'Arun',     'arun@company.com',     75000.00, 1, NULL, '2022-03-15', 'active'),
  (2,  'Priya',    'priya@company.com',    65000.00, 1, 1,    '2023-06-01', 'active'),
  (3,  'Karthik',  'karthik@company.com',  65000.00, 1, 1,    '2024-02-10', 'active'),
  (4,  'Divya',    'divya@company.com',    48000.00, 1, 2,    '2025-01-20', 'active'),
  (5,  'Meena',    'meena@company.com',    58000.00, 2, NULL, '2021-11-05', 'active'),
  (6,  'Suresh',   'suresh@company.com',   38000.00, 2, 5,    '2024-08-14', 'active'),
  (7,  'Vikram',   'vikram@company.com',   82000.00, 3, NULL, '2022-01-10', 'active'),
  (8,  'Ananya',   'ananya@company.com',   60000.00, 3, 7,    '2023-09-18', 'active'),
  (9,  'Rahul',    'rahul@company.com',    52000.00, 3, 7,    '2024-04-22', 'active'),
  (10, 'Sneha',    'sneha@company.com',    36000.00, 3, 7,    '2025-03-03', 'active'),
  (11, 'Ramesh',   'ramesh@company.com',   70000.00, 4, NULL, '2022-07-12', 'active'),
  (12, 'Nisha',    'nisha@company.com',    54000.00, 4, 11,   '2023-12-01', 'on_leave');

-- 3. Customers (Includes Chennai customers and 2 inactive customers with zero orders)
INSERT INTO customers (customer_id, customer_name, email, city, created_at) VALUES
  (1, 'Apex Retail Pvt Ltd',      'procurement@apexretail.in', 'Chennai',   '2024-01-12 10:00:00'),
  (2, 'Southern Traders',         'orders@southerntraders.in', 'Chennai',   '2024-03-05 14:30:00'),
  (3, 'Deccan Tech Solutions',    'accounts@deccantech.in',    'Hyderabad', '2024-05-19 09:15:00'),
  (4, 'Bengaluru Mart',           'buying@blrmart.in',         'Bangalore', '2024-07-22 11:45:00'),
  (5, 'Cauvery Logistics',        'ops@cauverylogistics.in',   'Chennai',   '2025-01-08 16:20:00'),
  (6, 'Kaveri Enterprises',       'info@kaverient.in',         'Coimbatore','2025-02-14 12:10:00'),
  (7, 'Marina Digital Hub',       'contact@marinadigital.in',  'Chennai',   '2025-04-01 09:00:00');

-- Note: Customers 6 (Kaveri Enterprises) and 7 (Marina Digital Hub) have NO orders.

-- 4. Products
INSERT INTO products (product_id, product_name, category, price, stock_quantity) VALUES
  (1, 'ProBook Laptop 15"',       'Electronics', 65000.00, 25),
  (2, 'UltraWide Monitor 27"',    'Electronics', 22000.00, 40),
  (3, 'Mechanical Keyboard',      'Accessories',  4500.00, 120),
  (4, 'Wireless Ergonomic Mouse', 'Accessories',  2200.00, 150),
  (5, 'ErgoMesh Office Chair',    'Furniture',   14500.00, 30),
  (6, 'Standing Desk Converter',  'Furniture',   11000.00, 18),
  (7, 'Cloud Analytics License',  'Software',    18000.00, 500);

-- 5. Orders (Spanning multiple months for monthly revenue, running totals, and LAG comparison)
INSERT INTO orders (order_id, customer_id, employee_id, order_date, status, total_amount) VALUES
  (1, 1, 7,  '2025-01-15 11:20:00', 'completed', 139000.00),
  (2, 2, 8,  '2025-01-24 15:40:00', 'completed',  44000.00),
  (3, 3, 7,  '2025-02-10 10:05:00', 'completed',  98500.00),
  (4, 1, 9,  '2025-02-22 17:10:00', 'completed',  36000.00),
  (5, 4, 8,  '2025-03-08 13:25:00', 'completed', 152500.00),
  (6, 5, 10, '2025-03-19 16:50:00', 'completed',  65500.00),
  (7, 2, 9,  '2025-04-05 12:15:00', 'completed', 110000.00),
  (8, 3, 7,  '2025-04-18 14:00:00', 'completed',  87000.00),
  (9, 4, 10, '2025-05-03 10:30:00', 'processing', 31000.00);

-- 6. Order Items (Exact line items summing up to each order's total_amount)
INSERT INTO order_items (order_item_id, order_id, product_id, quantity, unit_price) VALUES
  -- Order 1: 2 * 65000 + 2 * 4500 = 139000
  (1,  1, 1, 2, 65000.00),
  (2,  1, 3, 2,  4500.00),
  -- Order 2: 2 * 22000 = 44000
  (3,  2, 2, 2, 22000.00),
  -- Order 3: 1 * 65000 + 1 * 22000 + 5 * 2200 + 1 * 500? Wait: 65000 + 22000 + 11500? Let's make exact: 1*65000 + 1*14500 + 2*4500 + 5*2000? Let's match exact product prices!
  -- Wait: let's fix Order 3, 5, 6, 8, 9 math to match product prices cleanly:
  -- Order 3: 1*65000 + 1*22000 + 2*4500 + 1*2500? Better: 1*65000 + 1*14500 + 4*4500 + 1*1000? No: 1*65000 + 1*11000 + 5*4500 = 65000 + 11000 + 22500 = 98500! Exact!
  (4,  3, 1, 1, 65000.00),
  (5,  3, 6, 1, 11000.00),
  (6,  3, 3, 5,  4500.00),
  -- Order 4: 2 * 18000 = 36000
  (7,  4, 7, 2, 18000.00),
  -- Order 5: 2 * 65000 + 1 * 18000 + 1 * 4500 = 152500
  (8,  5, 1, 2, 65000.00),
  (9,  5, 7, 1, 18000.00),
  (10, 5, 3, 1,  4500.00),
  -- Order 6: 2 * 22000 + 1 * 14500 + 3 * 2200? 44000 + 14500 + 6600 = 65100. Let's make Order 6 = 1*22000 + 3*14500 = 65500! Exact!
  (11, 6, 2, 1, 22000.00),
  (12, 6, 5, 3, 14500.00),
  -- Order 7: 5 * 22000 = 110000
  (13, 7, 2, 5, 22000.00),
  -- Order 8: 1 * 65000 + 1 * 22000 = 87000
  (14, 8, 1, 1, 65000.00),
  (15, 8, 2, 1, 22000.00),
  -- Order 9: 2 * 11000 + 2 * 4500 = 31000
  (16, 9, 6, 2, 11000.00),
  (17, 9, 3, 2,  4500.00);
