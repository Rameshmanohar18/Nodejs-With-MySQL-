-- ============================================================================
-- Seed Data for V2 Multi-Tenant Schema (38 Tables — Modules 1-8)
-- ============================================================================

USE sales_analytics;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE approval_actions;
TRUNCATE TABLE approval_requests;
TRUNCATE TABLE approval_workflows;
TRUNCATE TABLE goods_receipts;
TRUNCATE TABLE purchase_order_items;
TRUNCATE TABLE purchase_orders;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE refunds;
TRUNCATE TABLE expenses;
TRUNCATE TABLE expense_categories;
TRUNCATE TABLE invoices;
TRUNCATE TABLE tax_rates;
TRUNCATE TABLE order_status_history;
TRUNCATE TABLE quotation_items;
TRUNCATE TABLE quotations;
TRUNCATE TABLE stock_transfers;
TRUNCATE TABLE warehouse_stock;
TRUNCATE TABLE warehouses;
TRUNCATE TABLE customer_interactions;
TRUNCATE TABLE leads;
TRUNCATE TABLE leave_requests;
TRUNCATE TABLE employee_attendance;
TRUNCATE TABLE employee_salary_history;
TRUNCATE TABLE employee_employment_history;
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
TRUNCATE TABLE organizations;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Organizations (2 tenants to verify strict data isolation)
INSERT INTO organizations (organization_id, organization_name, slug, email, plan, status) VALUES
  (1, 'Apex Corp India',       'apex-corp',   'hq@apexcorp.in',   'enterprise', 'active'),
  (2, 'Beta Retail Holdings',  'beta-retail', 'ops@betaretail.in','standard',   'active');

-- 2. Departments
INSERT INTO departments (department_id, organization_id, department_name, location) VALUES
  (1, 1, 'IT',        'Chennai'),
  (2, 1, 'HR',        'Bangalore'),
  (3, 1, 'Sales',     'Chennai'),
  (4, 1, 'Finance',   'Hyderabad'),
  (5, 1, 'Marketing', 'Bangalore'),
  (6, 2, 'Operations','Mumbai');

-- 3. Employees (Employee 13 has no assigned department; Employee 14 belongs to Org 2)
INSERT INTO employees (employee_id, organization_id, employee_name, email, salary, department_id, manager_id, joining_date, status) VALUES
  (1,  1, 'Arun',     'arun@company.com',     75000.00, 1,    NULL, '2022-03-15', 'active'),
  (2,  1, 'Priya',    'priya@company.com',    65000.00, 1,    1,    '2023-06-01', 'active'),
  (3,  1, 'Karthik',  'karthik@company.com',  65000.00, 1,    1,    '2024-02-10', 'active'),
  (4,  1, 'Divya',    'divya@company.com',    48000.00, 1,    2,    '2025-01-20', 'active'),
  (5,  1, 'Meena',    'meena@company.com',    58000.00, 2,    NULL, '2021-11-05', 'active'),
  (6,  1, 'Suresh',   'suresh@company.com',   38000.00, 2,    5,    '2024-08-14', 'active'),
  (7,  1, 'Vikram',   'vikram@company.com',   82000.00, 3,    NULL, '2022-01-10', 'active'),
  (8,  1, 'Ananya',   'ananya@company.com',   60000.00, 3,    7,    '2023-09-18', 'active'),
  (9,  1, 'Rahul',    'rahul@company.com',    52000.00, 3,    7,    '2024-04-22', 'active'),
  (10, 1, 'Sneha',    'sneha@company.com',    36000.00, 3,    7,    '2025-03-03', 'active'),
  (11, 1, 'Ramesh',   'ramesh@company.com',   70000.00, 4,    NULL, '2022-07-12', 'active'),
  (12, 1, 'Nisha',    'nisha@company.com',    54000.00, 4,    11,   '2023-12-01', 'on_leave'),
  (13, 1, 'Kiran',    'kiran@company.com',    45000.00, NULL, NULL, '2025-04-01', 'active'),
  (14, 2, 'Deepak',   'deepak@betaretail.in', 68000.00, 6,    NULL, '2023-02-01', 'active');

-- 4. Roles
INSERT INTO roles (role_id, role_name, description) VALUES
  (1, 'admin',   'Organization administrator with full access within their organization'),
  (2, 'manager', 'Department, HR, CRM, inventory, order, and analytics management'),
  (3, 'sales',   'Customer, CRM leads, order, and payment operations'),
  (4, 'analyst', 'Read-only access to analytics and business reports');

-- 5. Users (Password for all demo accounts: Password@123)
INSERT INTO users (user_id, organization_id, username, email, password_hash, role_id, employee_id, is_active) VALUES
  (1, 1, 'admin',      'admin@company.com',     '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 1, 1,  TRUE),
  (2, 1, 'vikram',     'vikram@company.com',    '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 2, 7,  TRUE),
  (3, 1, 'ananya',     'ananya@company.com',    '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 3, 8,  TRUE),
  (4, 1, 'ramesh',     'ramesh@company.com',    '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 4, 11, TRUE),
  (5, 2, 'beta_admin', 'admin@betaretail.in',   '$2b$10$A0jyPSxUJfV7uAmYRj53Ju6VNUVR3wSgT8BfJqcywenJwyH1U/YKK', 1, 14, TRUE);

-- 6. HR Salary History, Employment History, Attendance & Leave Requests
INSERT INTO employee_salary_history (organization_id, employee_id, old_salary, new_salary, change_reason, changed_by, effective_date) VALUES
  (1, 1, 65000.00, 75000.00, 'Annual appraisal & promotion', 1, '2024-04-01'),
  (1, 2, 55000.00, 65000.00, 'Senior engineer increment',    1, '2024-06-01'),
  (1, 7, 72000.00, 82000.00, 'Sales leadership bonus',       1, '2024-04-01');

INSERT INTO employee_employment_history (organization_id, employee_id, event_type, old_department_id, new_department_id, old_status, new_status, notes, changed_by) VALUES
  (1, 1, 'ONBOARDING', NULL, 1, NULL, 'active', 'Joined IT as Lead', 1),
  (1, 8, 'DEPARTMENT_TRANSFER', 5, 3, 'active', 'active', 'Transferred from Marketing to Sales', 1),
  (1, 12, 'STATUS_CHANGE', 4, 4, 'active', 'on_leave', 'Approved medical leave', 1);

INSERT INTO employee_attendance (organization_id, employee_id, attendance_date, check_in, check_out, status, notes) VALUES
  (1, 1, '2025-05-02', '09:05:00', '18:10:00', 'present',  'On time'),
  (1, 2, '2025-05-02', '09:20:00', '18:00:00', 'present',  NULL),
  (1, 7, '2025-05-02', '09:00:00', '19:00:00', 'present',  'Client meeting'),
  (1, 8, '2025-05-02', '09:30:00', '13:30:00', 'half_day', 'Half-day personal work'),
  (1, 12,'2025-05-02', NULL,       NULL,       'leave',    'Approved leave');

INSERT INTO leave_requests (organization_id, employee_id, leave_type, start_date, end_date, reason, status, reviewed_by, reviewed_at, review_comment) VALUES
  (1, 12, 'sick',   '2025-05-01', '2025-05-05', 'Medical recovery', 'approved', 1, '2025-04-30 10:00:00', 'Approved by admin'),
  (1, 4,  'casual', '2025-05-12', '2025-05-13', 'Family event',     'pending',  NULL, NULL, NULL);

-- 7. Customers (Org 1 + Org 2)
INSERT INTO customers (customer_id, organization_id, customer_name, email, phone, city, segment, is_active) VALUES
  (1, 1, 'Apex Retail Pvt Ltd',   'procurement@apexretail.in', '9840011101', 'Chennai',   'enterprise', TRUE),
  (2, 1, 'Southern Traders',      'orders@southerntraders.in', '9840011102', 'Chennai',   'mid_market', TRUE),
  (3, 1, 'Deccan Tech Solutions', 'accounts@deccantech.in',    '9840011103', 'Hyderabad', 'enterprise', TRUE),
  (4, 1, 'Bengaluru Mart',        'buying@blrmart.in',         '9840011104', 'Bangalore', 'enterprise', TRUE),
  (5, 1, 'Cauvery Logistics',     'ops@cauverylogistics.in',   '9840011105', 'Chennai',   'smb',        TRUE),
  (6, 1, 'Kaveri Enterprises',    'info@kaverient.in',         '9840011106', 'Coimbatore','smb',        TRUE),
  (7, 1, 'Marina Digital Hub',    'contact@marinadigital.in',  '9840011107', 'Chennai',   'smb',        FALSE),
  (8, 2, 'Mumbai Fresh Mart',     'buy@mumbaifresh.in',        '9820012345', 'Mumbai',    'enterprise', TRUE);

-- 8. CRM Leads & Interactions
INSERT INTO leads (lead_id, organization_id, lead_name, email, phone, company, city, source, status, assigned_to, estimated_value, next_followup_at, converted_customer_id, converted_at) VALUES
  (1, 1, 'Madras Cloud Systems', 'deals@madrascloud.in',  '9840022001', 'Madras Cloud Pvt Ltd', 'Chennai',   'referral', 'qualified', 8,  180000.00, '2025-05-10 11:00:00', NULL, NULL),
  (2, 1, 'Cochin Harbor Exports','sales@cochinexports.in','9840022002', 'Cochin Exports',       'Kochi',     'website',  'contacted', 9,  95000.00,  '2025-05-08 15:00:00', NULL, NULL),
  (3, 1, 'Apex Retail Lead',     'lead@apexretail.in',    '9840011101', 'Apex Retail Pvt Ltd',  'Chennai',   'outbound', 'converted', 7,  140000.00, NULL, 1, '2025-01-10 10:00:00'),
  (4, 2, 'Pune Agro Tech',       'info@puneagro.in',      '9820099900', 'Pune Agro Tech',       'Pune',      'website',  'new',       14, 75000.00,  '2025-05-09 10:30:00', NULL, NULL);

INSERT INTO customer_interactions (organization_id, customer_id, lead_id, employee_id, interaction_type, summary, next_followup_at, interaction_date) VALUES
  (1, 1,    NULL, 7, 'meeting',   'Quarterly hardware renewal discussion',       '2025-05-20 11:00:00', '2025-04-20 15:00:00'),
  (1, NULL, 1,    8, 'demo',      'Product demo for 15 laptops and monitors',    '2025-05-10 11:00:00', '2025-05-01 14:30:00'),
  (1, NULL, 2,    9, 'call',      'Introductory discovery call completed',       '2025-05-08 15:00:00', '2025-05-02 10:15:00');

-- 9. Categories & Products
INSERT INTO categories (category_id, organization_id, category_name, description) VALUES
  (1, 1, 'Electronics', 'Laptops, monitors, and computing hardware'),
  (2, 1, 'Accessories', 'Keyboards, mice, and peripherals'),
  (3, 1, 'Furniture',   'Ergonomic office chairs and desks'),
  (4, 1, 'Software',    'Enterprise software licenses and subscriptions'),
  (5, 2, 'Retail POS',  'Point of sale terminals');

INSERT INTO products (product_id, organization_id, product_name, category_id, sku, price, stock_quantity, reorder_level, is_active) VALUES
  (1, 1, 'ProBook Laptop 15"',       1, 'ELEC-LAP-001', 65000.00, 25,  10, TRUE),
  (2, 1, 'UltraWide Monitor 27"',    1, 'ELEC-MON-002', 22000.00, 40,  10, TRUE),
  (3, 1, 'Mechanical Keyboard',      2, 'ACC-KEY-003',   4500.00, 120, 20, TRUE),
  (4, 1, 'Wireless Ergonomic Mouse', 2, 'ACC-MOU-004',   2200.00, 8,   15, TRUE),
  (5, 1, 'ErgoMesh Office Chair',    3, 'FUR-CHR-005',  14500.00, 30,  8,  TRUE),
  (6, 1, 'Standing Desk Converter',  3, 'FUR-DSK-006',  11000.00, 5,   10, TRUE),
  (7, 1, 'Cloud Analytics License',  4, 'SOFT-CLD-007', 18000.00, 500, 25, TRUE),
  (8, 1, 'USB-C Docking Station',    2, 'ACC-DOC-008',   7500.00, 15,  5,  TRUE),
  (9, 2, 'Barcode Scanner Pro',      5, 'POS-SCN-001',   5500.00, 50,  10, TRUE);

-- 10. Inventory Transactions
INSERT INTO inventory_transactions (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes) VALUES
  (1, 1, 1, 'IN',  31, 0,  31, 'OPENING_STOCK', NULL, 'Initial laptop inventory'),
  (1, 1, 3, 'OUT', -6, 31, 25, 'ORDER', 1, 'Sold across completed orders'),
  (1, 2, 1, 'IN',  50, 0,  50, 'OPENING_STOCK', NULL, 'Initial monitor inventory'),
  (1, 2, 3, 'OUT', -10,50, 40, 'ORDER', 2, 'Sold across completed orders'),
  (1, 4, 1, 'IN',  8,  0,  8,  'OPENING_STOCK', NULL, 'Low initial mouse stock'),
  (1, 6, 1, 'IN',  8,  0,  8,  'OPENING_STOCK', NULL, 'Initial standing desk stock'),
  (1, 6, 3, 'OUT', -3, 8,  5,  'ORDER', 3, 'Sold across orders 3 and 9');

-- 11. Warehouses, Warehouse Stock & Transfers (Module 5)
INSERT INTO warehouses (warehouse_id, organization_id, warehouse_name, code, city, is_active) VALUES
  (1, 1, 'Chennai Central Hub',   'WH-CHN-01', 'Chennai',   TRUE),
  (2, 1, 'Bangalore Tech Depot',  'WH-BLR-02', 'Bangalore', TRUE),
  (3, 2, 'Mumbai West Warehouse', 'WH-BOM-01', 'Mumbai',    TRUE);

INSERT INTO warehouse_stock (organization_id, warehouse_id, product_id, quantity_on_hand, reserved_quantity, damaged_quantity) VALUES
  (1, 1, 1, 15, 0, 0),
  (1, 2, 1, 10, 0, 0),
  (1, 1, 2, 25, 0, 0),
  (1, 2, 2, 15, 0, 0),
  (1, 1, 3, 80, 0, 0),
  (1, 2, 3, 40, 2, 0),
  (1, 1, 4,  8, 0, 1),
  (1, 1, 5, 30, 0, 0),
  (1, 1, 6,  5, 2, 0),
  (1, 1, 7, 500,0, 0),
  (1, 1, 8, 15, 0, 0),
  (2, 3, 9, 50, 0, 0);

INSERT INTO stock_transfers (organization_id, from_warehouse_id, to_warehouse_id, product_id, quantity, status, transferred_by, notes) VALUES
  (1, 1, 2, 1, 5, 'completed', 1, 'Rebalanced laptops to Bangalore depot');

-- 12. Quotations, Orders, Order Items & Status History (Module 4)
INSERT INTO quotations (quotation_id, organization_id, quotation_number, customer_id, employee_id, status, discount_status, subtotal_amount, discount_amount, total_amount, valid_until, approved_by, notes) VALUES
  (1, 1, 'QTN-2025-0001', 1, 7, 'sent',     'pending',      130000.00, 15000.00, 115000.00, '2026-12-31', NULL, 'Bulk enterprise quote awaiting discount approval'),
  (2, 1, 'QTN-2025-0002', 2, 8, 'approved', 'not_required',  44000.00,     0.00,  44000.00, '2026-12-31', 2,    'Approved monitor quote ready to convert');

INSERT INTO quotation_items (quotation_id, product_id, quantity, unit_price) VALUES
  (1, 1, 2, 65000.00),
  (2, 2, 2, 22000.00);

INSERT INTO orders (order_id, organization_id, order_number, customer_id, employee_id, order_date, status, fulfillment_status, subtotal_amount, discount_amount, total_amount, commission_rate, commission_amount) VALUES
  (1,  1, 'ORD-2025-0001', 1, 7,  '2025-01-15 11:20:00', 'completed',  'fulfilled', 139000.00, 0.00,    139000.00, 5.00, 6950.00),
  (2,  1, 'ORD-2025-0002', 2, 8,  '2025-01-24 15:40:00', 'completed',  'fulfilled',  44000.00, 0.00,     44000.00, 5.00, 2200.00),
  (3,  1, 'ORD-2025-0003', 3, 7,  '2025-02-10 10:05:00', 'completed',  'fulfilled',  98500.00, 3500.00,  95000.00, 5.00, 4750.00),
  (4,  1, 'ORD-2025-0004', 1, 9,  '2025-02-22 17:10:00', 'completed',  'fulfilled',  36000.00, 0.00,     36000.00, 5.00, 1800.00),
  (5,  1, 'ORD-2025-0005', 4, 8,  '2025-03-08 13:25:00', 'completed',  'fulfilled', 152500.00, 2500.00, 150000.00, 5.00, 7500.00),
  (6,  1, 'ORD-2025-0006', 5, 10, '2025-03-19 16:50:00', 'completed',  'fulfilled',  65500.00, 0.00,     65500.00, 5.00, 3275.00),
  (7,  1, 'ORD-2025-0007', 2, 9,  '2025-04-05 12:15:00', 'completed',  'fulfilled', 110000.00, 5000.00, 105000.00, 5.00, 5250.00),
  (8,  1, 'ORD-2025-0008', 3, 7,  '2025-04-18 14:00:00', 'completed',  'fulfilled',  87000.00, 0.00,     87000.00, 5.00, 4350.00),
  (9,  1, 'ORD-2025-0009', 4, 10, '2025-05-03 10:30:00', 'processing', 'pending',    31000.00, 0.00,     31000.00, 5.00, 1550.00),
  (10, 2, 'ORD-2025-0010', 8, 14, '2025-05-01 11:00:00', 'completed',  'fulfilled',  11000.00, 0.00,     11000.00, 5.00,  550.00);

INSERT INTO order_items (order_item_id, order_id, product_id, quantity, fulfilled_quantity, backordered_quantity, unit_price) VALUES
  (1,  1, 1, 2, 2, 0, 65000.00),
  (2,  1, 3, 2, 2, 0,  4500.00),
  (3,  2, 2, 2, 2, 0, 22000.00),
  (4,  3, 1, 1, 1, 0, 65000.00),
  (5,  3, 6, 1, 1, 0, 11000.00),
  (6,  3, 3, 5, 5, 0,  4500.00),
  (7,  4, 7, 2, 2, 0, 18000.00),
  (8,  5, 1, 2, 2, 0, 65000.00),
  (9,  5, 7, 1, 1, 0, 18000.00),
  (10, 5, 3, 1, 1, 0,  4500.00),
  (11, 6, 2, 1, 1, 0, 22000.00),
  (12, 6, 5, 3, 3, 0, 14500.00),
  (13, 7, 2, 5, 5, 0, 22000.00),
  (14, 8, 1, 1, 1, 0, 65000.00),
  (15, 8, 2, 1, 1, 0, 22000.00),
  (16, 9, 6, 2, 0, 0, 11000.00),
  (17, 9, 3, 2, 0, 0,  4500.00),
  (18, 10,9, 2, 2, 0,  5500.00);

INSERT INTO order_status_history (organization_id, order_id, old_status, new_status, changed_by, notes) VALUES
  (1, 1, NULL, 'pending', 2, 'Order created'),
  (1, 1, 'pending', 'completed', 2, 'Order paid and fulfilled'),
  (1, 9, NULL, 'pending', 3, 'Order created'),
  (1, 9, 'pending', 'processing', 2, 'Queued for warehouse dispatch');

-- 13. Tax Rates, Invoices, Payments, Refunds & Expenses (Module 6)
INSERT INTO tax_rates (tax_rate_id, organization_id, tax_name, rate_percent, is_default, is_active) VALUES
  (1, 1, 'GST 18%', 18.00, TRUE,  TRUE),
  (2, 1, 'GST 5%',   5.00, FALSE, TRUE),
  (3, 2, 'GST 18%', 18.00, TRUE,  TRUE);

INSERT INTO invoices (invoice_id, organization_id, invoice_number, order_id, customer_id, tax_rate_id, subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount, status, issued_at, due_date) VALUES
  (1, 1, 'INV-2025-0001', 1, 1, 1, 139000.00, 0.00, 25020.00, 164020.00, 139000.00, 'partially_paid', '2025-01-15', '2025-02-14'),
  (2, 1, 'INV-2025-0002', 2, 2, 1,  44000.00, 0.00,  7920.00,  51920.00,  44000.00, 'partially_paid', '2025-01-24', '2025-02-23'),
  (3, 1, 'INV-2025-0008', 8, 3, 1,  87000.00, 0.00, 15660.00, 102660.00,      0.00, 'overdue',        '2025-04-18', '2025-05-18'),
  (4, 1, 'INV-2025-0009', 9, 4, 1,  31000.00, 0.00,  5580.00,  36580.00,      0.00, 'unpaid',         '2025-05-03', '2026-12-31');

-- 14. Payments & Refunds
INSERT INTO payments (payment_id, organization_id, order_id, payment_reference, amount, payment_method, status, paid_at) VALUES
  (1,  1, 1,  'PAY-2025-0001',  139000.00, 'bank_transfer', 'success', '2025-01-15 11:25:00'),
  (2,  1, 2,  'PAY-2025-0002',   44000.00, 'upi',           'success', '2025-01-24 15:45:00'),
  (3,  1, 3,  'PAY-2025-0003A',  95000.00, 'card',          'failed',  NULL),
  (4,  1, 3,  'PAY-2025-0003B',  95000.00, 'bank_transfer', 'success', '2025-02-10 10:30:00'),
  (5,  1, 4,  'PAY-2025-0004',   36000.00, 'upi',           'success', '2025-02-22 17:15:00'),
  (6,  1, 5,  'PAY-2025-0005',  150000.00, 'bank_transfer', 'success', '2025-03-08 13:30:00'),
  (7,  1, 6,  'PAY-2025-0006',   65500.00, 'card',          'success', '2025-03-19 16:55:00'),
  (8,  1, 7,  'PAY-2025-0007',  105000.00, 'bank_transfer', 'success', '2025-04-05 12:20:00'),
  (9,  1, 8,  'PAY-2025-0008',   87000.00, 'upi',           'pending', NULL),
  (10, 2, 10, 'PAY-2025-0010',   11000.00, 'upi',           'success', '2025-05-01 11:05:00');

INSERT INTO refunds (refund_id, organization_id, payment_id, order_id, refund_reference, amount, reason, status, processed_by, refunded_at) VALUES
  (1, 1, 7, 6, 'REF-2025-0001', 2500.00, 'Goodwill credit for minor packaging damage', 'completed', 1, '2025-03-22 14:00:00');

INSERT INTO expense_categories (expense_category_id, organization_id, category_name, description) VALUES
  (1, 1, 'Cloud Infrastructure', 'Hosting, databases, and monitoring tools'),
  (2, 1, 'Logistics & Shipping', 'Warehouse freight and last-mile delivery'),
  (3, 1, 'Marketing & Events',   'Digital ads and customer outreach');

INSERT INTO expenses (organization_id, expense_category_id, title, amount, expense_date, recorded_by, notes) VALUES
  (1, 1, 'AWS & MySQL Hosting Jan',    18000.00, '2025-01-31', 1, 'Monthly cloud infra'),
  (1, 2, 'Chennai-BLR Freight Feb',    12000.00, '2025-02-20', 2, 'Inter-warehouse transfer'),
  (1, 3, 'Q1 Digital Ad Campaign',     25000.00, '2025-03-15', 2, 'Lead generation ads'),
  (1, 2, 'Courier Dispatch Apr',       14500.00, '2025-04-22', 2, 'Customer deliveries');

-- 13. Employee Targets
INSERT INTO employee_targets (organization_id, employee_id, target_month, target_amount) VALUES
  (1, 7,  '2025-01', 120000.00),
  (1, 8,  '2025-01',  50000.00),
  (1, 7,  '2025-02', 100000.00),
  (1, 9,  '2025-02',  35000.00),
  (1, 8,  '2025-03', 125000.00),
  (1, 10, '2025-03',  60000.00),
  (1, 9,  '2025-04', 100000.00),
  (1, 7,  '2025-04', 100000.00),
  (1, 10, '2025-05',  50000.00);

-- 15. Suppliers, Purchase Orders & Goods Receipts (Module 7)
INSERT INTO suppliers (supplier_id, organization_id, supplier_name, contact_name, email, phone, city, status) VALUES
  (1, 1, 'Bharat Silicon Distributors', 'Karthik Rao',  'supply@bharatsilicon.in', '9840055001', 'Chennai',   'active'),
  (2, 1, 'Deccan Ergonomics Ltd',       'Anjali Menon', 'orders@deccanergo.in',    '9840055002', 'Bangalore', 'active'),
  (3, 2, 'Western POS Hardware',        'Suresh Nair',  'sales@westernpos.in',     '9820055003', 'Mumbai',    'active');

INSERT INTO purchase_orders (purchase_order_id, organization_id, po_number, supplier_id, warehouse_id, created_by, status, approval_status, total_amount, expected_delivery_date, supplier_invoice_number, payment_status, paid_amount, notes) VALUES
  (1, 1, 'PO-2025-0001', 1, 1, 1, 'received',           'approved', 260000.00, '2025-02-05', 'SUP-INV-101', 'paid',   260000.00, 'Q1 laptop replenishment'),
  (2, 1, 'PO-2025-0002', 2, 1, 2, 'partially_received', 'approved',  80000.00, '2025-05-15', 'SUP-INV-204', 'unpaid',      0.00, 'Standing desk & chair restock'),
  (3, 1, 'PO-2025-0003', 1, 2, 2, 'pending_approval',   'pending',  180000.00, '2025-06-01', NULL,          'unpaid',      0.00, 'Awaiting multi-level approval');

INSERT INTO purchase_order_items (po_item_id, purchase_order_id, product_id, ordered_quantity, received_quantity, unit_cost) VALUES
  (1, 1, 1, 5, 5, 52000.00),
  (2, 2, 6, 10, 4, 8000.00),
  (3, 3, 2, 10, 0, 18000.00);

INSERT INTO goods_receipts (organization_id, purchase_order_id, po_item_id, product_id, warehouse_id, quantity_received, received_by, notes) VALUES
  (1, 1, 1, 1, 1, 5, 1, 'Full laptop shipment verified'),
  (1, 2, 2, 6, 1, 4, 2, 'First partial batch of 4 standing desks');

-- 16. Approval Workflows, Requests & Actions (Module 8)
INSERT INTO approval_workflows (workflow_id, organization_id, workflow_name, entity_type, min_amount, required_levels, sla_hours, is_active) VALUES
  (1, 1, 'Standard Discount Approval',   'discount',            5000.00,  1, 24, TRUE),
  (2, 1, 'High-Value PO 2-Level Approval','purchase_order',   100000.00, 2, 48, TRUE),
  (3, 1, 'Manager Leave Approval',       'leave_request',          0.00,  1, 24, TRUE),
  (4, 1, 'Refund Approval Policy',       'refund',              2000.00,  2, 12, TRUE);

INSERT INTO approval_requests (request_id, organization_id, workflow_id, entity_type, entity_id, requested_by, current_level, required_levels, amount, status, delegated_to, due_at, reason) VALUES
  (1, 1, 1, 'discount',       1, 2, 1, 1,  15000.00, 'pending', NULL, '2026-12-31 23:59:59', 'Enterprise bulk discount on QTN-2025-0001'),
  (2, 1, 2, 'purchase_order', 3, 2, 1, 2, 180000.00, 'pending', NULL, '2025-05-01 12:00:00', 'Overdue SLA demo request for PO-2025-0003');

INSERT INTO approval_actions (organization_id, request_id, level_number, actor_user_id, action, comment) VALUES
  (1, 1, 1, 2, 'SUBMITTED', 'Submitted quotation discount for approval'),
  (1, 2, 1, 2, 'SUBMITTED', 'Submitted high-value PO for 2-level review');

-- 17. Audit Logs
INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, details, ip_address) VALUES
  (1, 1, 'SEED_INIT', 'system', '0', JSON_OBJECT('note', 'V2 Multi-tenant, HR & CRM seed completed'), '127.0.0.1');
