-- ============================================================================
-- Seed Data for Sales & Employee Analytics API (13 Tables)
-- ============================================================================

USE sales_analytics;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE employee_targets;
TRUNCATE TABLE payments;
TRUNCATE TABLE order_items;
TRUNCATE TABLE orders;
TRUNCATE TABLE inventory_transactions;
TRUNCATE TABLE products;
TRUNCATE TABLE categories;
TRUNCATE TABLE customers;
TRUNCATE TABLE users;
TRUNCATE TABLE roles;
TRUNCATE TABLE employees;
TRUNCATE TABLE departments;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Departments
INSERT INTO departments (department_id, department_name, location) VALUES
  (1, 'IT', 'Chennai'),
  (2, 'HR', 'Bangalore'),
  (3, 'Sales', 'Chennai'),
  (4, 'Finance', 'Hyderabad'),
  (5, 'Marketing', 'Bangalore');

-- 2. Employees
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

-- 3. Roles
INSERT INTO roles (role_id, role_name, description) VALUES
  (1, 'admin',   'Full system administration including employees, users, and audit logs'),
  (2, 'manager', 'Department, inventory, order, and analytics management'),
  (3, 'sales',   'Customer, order, and payment operations'),
  (4, 'analyst', 'Read-only access to analytics and business reports');

-- 4. Users (Demo password for all seeded users: Password@123 — updated dynamically in init.js as well)
INSERT INTO users (user_id, username, email, password_hash, role_id, employee_id, is_active) VALUES
  (1, 'admin',   'admin@company.com',   '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 1, 1,  TRUE),
  (2, 'vikram',  'vikram@company.com',  '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 2, 7,  TRUE),
  (3, 'ananya',  'ananya@company.com',  '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 3, 8,  TRUE),
  (4, 'ramesh',  'ramesh@company.com',  '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 4, 11, TRUE);

-- 5. Customers (Customers 6 and 7 have never ordered; customer 7 is inactive)
INSERT INTO customers (customer_id, customer_name, email, phone, city, is_active) VALUES
  (1, 'Apex Retail Pvt Ltd',   'procurement@apexretail.in', '9840011101', 'Chennai',   TRUE),
  (2, 'Southern Traders',      'orders@southerntraders.in', '9840011102', 'Chennai',   TRUE),
  (3, 'Deccan Tech Solutions', 'accounts@deccantech.in',    '9840011103', 'Hyderabad', TRUE),
  (4, 'Bengaluru Mart',        'buying@blrmart.in',         '9840011104', 'Bangalore', TRUE),
  (5, 'Cauvery Logistics',     'ops@cauverylogistics.in',   '9840011105', 'Chennai',   TRUE),
  (6, 'Kaveri Enterprises',    'info@kaverient.in',         '9840011106', 'Coimbatore',TRUE),
  (7, 'Marina Digital Hub',    'contact@marinadigital.in',  '9840011107', 'Chennai',   FALSE);

-- 6. Categories
INSERT INTO categories (category_id, category_name, description) VALUES
  (1, 'Electronics', 'Laptops, monitors, and computing hardware'),
  (2, 'Accessories', 'Keyboards, mice, and peripherals'),
  (3, 'Furniture',   'Ergonomic office chairs and desks'),
  (4, 'Software',    'Enterprise software licenses and subscriptions');

-- 7. Products (Product 6 is low-stock; Product 8 has never been sold)
INSERT INTO products (product_id, product_name, category_id, sku, price, stock_quantity, reorder_level, is_active) VALUES
  (1, 'ProBook Laptop 15"',       1, 'ELEC-LAP-001', 65000.00, 25,  10, TRUE),
  (2, 'UltraWide Monitor 27"',    1, 'ELEC-MON-002', 22000.00, 40,  10, TRUE),
  (3, 'Mechanical Keyboard',      2, 'ACC-KEY-003',   4500.00, 120, 20, TRUE),
  (4, 'Wireless Ergonomic Mouse', 2, 'ACC-MOU-004',   2200.00, 8,   15, TRUE),
  (5, 'ErgoMesh Office Chair',    3, 'FUR-CHR-005',  14500.00, 30,  8,  TRUE),
  (6, 'Standing Desk Converter',  3, 'FUR-DSK-006',  11000.00, 5,   10, TRUE),
  (7, 'Cloud Analytics License',  4, 'SOFT-CLD-007', 18000.00, 500, 25, TRUE),
  (8, 'USB-C Docking Station',    2, 'ACC-DOC-008',   7500.00, 15,  5,  TRUE);

-- 8. Inventory Transactions
INSERT INTO inventory_transactions (product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes) VALUES
  (1, 1, 'IN',  31, 0,  31, 'OPENING_STOCK', NULL, 'Initial laptop inventory'),
  (1, 3, 'OUT', -6, 31, 25, 'ORDER', 1, 'Sold across completed orders'),
  (2, 1, 'IN',  50, 0,  50, 'OPENING_STOCK', NULL, 'Initial monitor inventory'),
  (2, 3, 'OUT', -10,50, 40, 'ORDER', 2, 'Sold across completed orders'),
  (4, 1, 'IN',  8,  0,  8,  'OPENING_STOCK', NULL, 'Low initial mouse stock'),
  (6, 1, 'IN',  8,  0,  8,  'OPENING_STOCK', NULL, 'Initial standing desk stock'),
  (6, 3, 'OUT', -3, 8,  5,  'ORDER', 3, 'Sold across orders 3 and 9');

-- 9. Orders
INSERT INTO orders (order_id, order_number, customer_id, employee_id, order_date, status, subtotal_amount, discount_amount, total_amount) VALUES
  (1, 'ORD-2025-0001', 1, 7,  '2025-01-15 11:20:00', 'completed',  139000.00, 0.00,    139000.00),
  (2, 'ORD-2025-0002', 2, 8,  '2025-01-24 15:40:00', 'completed',   44000.00, 0.00,     44000.00),
  (3, 'ORD-2025-0003', 3, 7,  '2025-02-10 10:05:00', 'completed',   98500.00, 3500.00,  95000.00),
  (4, 'ORD-2025-0004', 1, 9,  '2025-02-22 17:10:00', 'completed',   36000.00, 0.00,     36000.00),
  (5, 'ORD-2025-0005', 4, 8,  '2025-03-08 13:25:00', 'completed',  152500.00, 2500.00, 150000.00),
  (6, 'ORD-2025-0006', 5, 10, '2025-03-19 16:50:00', 'completed',   65500.00, 0.00,     65500.00),
  (7, 'ORD-2025-0007', 2, 9,  '2025-04-05 12:15:00', 'completed',  110000.00, 5000.00, 105000.00),
  (8, 'ORD-2025-0008', 3, 7,  '2025-04-18 14:00:00', 'completed',   87000.00, 0.00,     87000.00),
  (9, 'ORD-2025-0009', 4, 10, '2025-05-03 10:30:00', 'processing',  31000.00, 0.00,     31000.00);

-- 10. Order Items
INSERT INTO order_items (order_item_id, order_id, product_id, quantity, unit_price) VALUES
  (1,  1, 1, 2, 65000.00),
  (2,  1, 3, 2,  4500.00),
  (3,  2, 2, 2, 22000.00),
  (4,  3, 1, 1, 65000.00),
  (5,  3, 6, 1, 11000.00),
  (6,  3, 3, 5,  4500.00),
  (7,  4, 7, 2, 18000.00),
  (8,  5, 1, 2, 65000.00),
  (9,  5, 7, 1, 18000.00),
  (10, 5, 3, 1,  4500.00),
  (11, 6, 2, 1, 22000.00),
  (12, 6, 5, 3, 14500.00),
  (13, 7, 2, 5, 22000.00),
  (14, 8, 1, 1, 65000.00),
  (15, 8, 2, 1, 22000.00),
  (16, 9, 6, 2, 11000.00),
  (17, 9, 3, 2,  4500.00);

-- 11. Payments (Order 3 shows failed attempt + successful retry; Order 9 is unpaid)
INSERT INTO payments (payment_id, order_id, payment_reference, amount, payment_method, status, paid_at) VALUES
  (1, 1, 'PAY-2025-0001', 139000.00, 'bank_transfer', 'success', '2025-01-15 11:25:00'),
  (2, 2, 'PAY-2025-0002',  44000.00, 'upi',           'success', '2025-01-24 15:45:00'),
  (3, 3, 'PAY-2025-0003A', 95000.00, 'card',          'failed',  NULL),
  (4, 3, 'PAY-2025-0003B', 95000.00, 'bank_transfer', 'success', '2025-02-10 10:30:00'),
  (5, 4, 'PAY-2025-0004',  36000.00, 'upi',           'success', '2025-02-22 17:15:00'),
  (6, 5, 'PAY-2025-0005', 150000.00, 'bank_transfer', 'success', '2025-03-08 13:30:00'),
  (7, 6, 'PAY-2025-0006',  65500.00, 'card',          'success', '2025-03-19 16:55:00'),
  (8, 7, 'PAY-2025-0007', 105000.00, 'bank_transfer', 'success', '2025-04-05 12:20:00'),
  (9, 8, 'PAY-2025-0008',  87000.00, 'upi',           'pending', NULL);

-- 12. Employee Targets
INSERT INTO employee_targets (employee_id, target_month, target_amount) VALUES
  (7,  '2025-01', 120000.00),
  (8,  '2025-01',  50000.00),
  (7,  '2025-02', 100000.00),
  (9,  '2025-02',  35000.00),
  (8,  '2025-03', 125000.00),
  (10, '2025-03',  60000.00),
  (9,  '2025-04', 100000.00),
  (7,  '2025-04', 100000.00),
  (10, '2025-05',  50000.00);

-- 13. Audit Logs
INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES
  (1, 'SEED_INIT', 'system', '0', JSON_OBJECT('note', 'Initial 13-table seed completed'), '127.0.0.1');
