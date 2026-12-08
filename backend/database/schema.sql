-- ============================================================================
-- Sales & Employee Analytics API — V2 Multi-Tenant Schema (Modules 1-8)
-- Covers 38 Relational Tables + 2 Analytical Views
-- ============================================================================
CREATE DATABASE IF NOT EXISTS sales_analytics CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sales_analytics;
SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW IF EXISTS monthly_sales_report;
DROP VIEW IF EXISTS employee_performance_summary;
DROP TABLE IF EXISTS approval_actions;
DROP TABLE IF EXISTS approval_requests;
DROP TABLE IF EXISTS approval_workflows;
DROP TABLE IF EXISTS goods_receipts;
DROP TABLE IF EXISTS purchase_order_items;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS expense_categories;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS tax_rates;
DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS quotation_items;
DROP TABLE IF EXISTS quotations;
DROP TABLE IF EXISTS stock_transfers;
DROP TABLE IF EXISTS warehouse_stock;
DROP TABLE IF EXISTS warehouses;
DROP TABLE IF EXISTS customer_interactions;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS leave_requests;
DROP TABLE IF EXISTS employee_attendance;
DROP TABLE IF EXISTS employee_salary_history;
DROP TABLE IF EXISTS employee_employment_history;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS employee_targets;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS inventory_transactions;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS organizations;
SET FOREIGN_KEY_CHECKS = 1;
-- 1. organizations (Multi-tenant root entity)
CREATE TABLE organizations (
  organization_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL,
  plan VARCHAR(30) NOT NULL DEFAULT 'standard',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_org_status CHECK (status IN ('active', 'suspended')),
  CONSTRAINT chk_org_plan CHECK (plan IN ('free', 'standard', 'enterprise'))
) ENGINE = InnoDB;
-- 2. departments (Tenant-scoped)
CREATE TABLE departments (
  department_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  department_name VARCHAR(100) NOT NULL,
  location VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_department UNIQUE (organization_id, department_name),
  CONSTRAINT fk_dept_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 3. employees (Tenant-scoped; department_id nullable to support unassigned employees)
CREATE TABLE employees (
  employee_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  salary DECIMAL(10, 2) NOT NULL,
  department_id INT NULL,
  manager_id INT NULL,
  joining_date DATE NOT NULL,
  offboarded_at DATE NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_employee_email UNIQUE (organization_id, email),
  CONSTRAINT chk_employees_salary CHECK (salary > 0),
  CONSTRAINT chk_employees_status CHECK (
    status IN ('active', 'inactive', 'on_leave', 'offboarded')
  ),
  CONSTRAINT fk_employees_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_employees_department FOREIGN KEY (department_id) REFERENCES departments(department_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_employees_manager FOREIGN KEY (manager_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 4. roles
CREATE TABLE roles (
  role_id INT AUTO_INCREMENT PRIMARY KEY,
  role_name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB;
-- 5. users (Tenant-scoped login accounts)
CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  username VARCHAR(60) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  employee_id INT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_username UNIQUE (organization_id, username),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT fk_users_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_users_employee FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 6. employee_salary_history (Module 2 HR)
CREATE TABLE employee_salary_history (
  salary_history_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_id INT NOT NULL,
  old_salary DECIMAL(10, 2) NULL,
  new_salary DECIMAL(10, 2) NOT NULL,
  change_reason VARCHAR(255) NULL,
  changed_by INT NULL,
  effective_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_sal_hist_new CHECK (new_salary > 0),
  CONSTRAINT fk_sal_hist_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_sal_hist_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_sal_hist_user FOREIGN KEY (changed_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 7. employee_employment_history (Module 2 HR: onboarding, offboarding, transfers, manager/status changes)
CREATE TABLE employee_employment_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_id INT NOT NULL,
  event_type VARCHAR(40) NOT NULL,
  old_department_id INT NULL,
  new_department_id INT NULL,
  old_manager_id INT NULL,
  new_manager_id INT NULL,
  old_status VARCHAR(20) NULL,
  new_status VARCHAR(20) NULL,
  notes VARCHAR(255) NULL,
  changed_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_emp_hist_type CHECK (
    event_type IN (
      'ONBOARDING',
      'OFFBOARDING',
      'DEPARTMENT_TRANSFER',
      'MANAGER_CHANGE',
      'STATUS_CHANGE'
    )
  ),
  CONSTRAINT fk_emp_hist_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_emp_hist_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_emp_hist_old_dept FOREIGN KEY (old_department_id) REFERENCES departments(department_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_emp_hist_new_dept FOREIGN KEY (new_department_id) REFERENCES departments(department_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_emp_hist_user FOREIGN KEY (changed_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 8. employee_attendance (Module 2 HR)
CREATE TABLE employee_attendance (
  attendance_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_id INT NOT NULL,
  attendance_date DATE NOT NULL,
  check_in TIME NULL,
  check_out TIME NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'present',
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_emp_attendance_day UNIQUE (employee_id, attendance_date),
  CONSTRAINT chk_attendance_status CHECK (
    status IN ('present', 'absent', 'half_day', 'leave')
  ),
  CONSTRAINT fk_att_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_att_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE = InnoDB;
-- 9. leave_requests (Module 2 HR)
CREATE TABLE leave_requests (
  leave_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_id INT NOT NULL,
  leave_type VARCHAR(30) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason VARCHAR(255) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  review_comment VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_leave_type CHECK (
    leave_type IN ('annual', 'sick', 'casual', 'unpaid')
  ),
  CONSTRAINT chk_leave_status CHECK (
    status IN ('pending', 'approved', 'rejected', 'cancelled')
  ),
  CONSTRAINT chk_leave_dates CHECK (end_date >= start_date),
  CONSTRAINT fk_leave_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_leave_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 10. customers (Tenant-scoped)
CREATE TABLE customers (
  customer_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(25) NULL,
  city VARCHAR(100) NOT NULL,
  segment VARCHAR(30) NOT NULL DEFAULT 'standard',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_customer_email UNIQUE (organization_id, email),
  CONSTRAINT fk_customers_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 11. leads (Module 3 CRM)
CREATE TABLE leads (
  lead_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  lead_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(25) NULL,
  company VARCHAR(120) NULL,
  city VARCHAR(100) NOT NULL,
  source VARCHAR(60) NOT NULL DEFAULT 'website',
  status VARCHAR(30) NOT NULL DEFAULT 'new',
  assigned_to INT NULL,
  estimated_value DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  next_followup_at DATETIME NULL,
  converted_customer_id INT NULL,
  converted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_lead_email UNIQUE (organization_id, email),
  CONSTRAINT chk_lead_status CHECK (
    status IN (
      'new',
      'contacted',
      'qualified',
      'proposal',
      'converted',
      'lost'
    )
  ),
  CONSTRAINT chk_lead_value CHECK (estimated_value >= 0),
  CONSTRAINT fk_leads_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_leads_emp FOREIGN KEY (assigned_to) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_leads_customer FOREIGN KEY (converted_customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 12. customer_interactions (Module 3 CRM)
CREATE TABLE customer_interactions (
  interaction_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  customer_id INT NULL,
  lead_id INT NULL,
  employee_id INT NOT NULL,
  interaction_type VARCHAR(30) NOT NULL,
  summary VARCHAR(500) NOT NULL,
  next_followup_at DATETIME NULL,
  interaction_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_interaction_type CHECK (
    interaction_type IN ('call', 'email', 'meeting', 'demo', 'follow_up')
  ),
  CONSTRAINT fk_int_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_int_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_int_lead FOREIGN KEY (lead_id) REFERENCES leads(lead_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_int_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 13. categories (Tenant-scoped)
CREATE TABLE categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  category_name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_category UNIQUE (organization_id, category_name),
  CONSTRAINT fk_cat_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 14. products (Tenant-scoped)
CREATE TABLE products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  product_name VARCHAR(120) NOT NULL,
  category_id INT NOT NULL,
  sku VARCHAR(50) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  stock_quantity INT NOT NULL DEFAULT 0,
  reorder_level INT NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_sku UNIQUE (organization_id, sku),
  CONSTRAINT chk_products_price CHECK (price >= 0),
  CONSTRAINT chk_products_stock CHECK (stock_quantity >= 0),
  CONSTRAINT chk_products_reorder CHECK (reorder_level >= 0),
  CONSTRAINT fk_products_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(category_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 15. warehouses (Module 5)
CREATE TABLE warehouses (
  warehouse_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  warehouse_name VARCHAR(120) NOT NULL,
  code VARCHAR(40) NOT NULL,
  city VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_warehouse_code UNIQUE (organization_id, code),
  CONSTRAINT fk_wh_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 16. warehouse_stock (Module 5)
CREATE TABLE warehouse_stock (
  warehouse_stock_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  warehouse_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity_on_hand INT NOT NULL DEFAULT 0,
  reserved_quantity INT NOT NULL DEFAULT 0,
  damaged_quantity INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_wh_product UNIQUE (warehouse_id, product_id),
  CONSTRAINT chk_wh_qty CHECK (quantity_on_hand >= 0),
  CONSTRAINT chk_wh_reserved CHECK (reserved_quantity >= 0),
  CONSTRAINT chk_wh_damaged CHECK (damaged_quantity >= 0),
  CONSTRAINT fk_whs_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_whs_wh FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_whs_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE = InnoDB;
-- 17. stock_transfers (Module 5)
CREATE TABLE stock_transfers (
  transfer_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  from_warehouse_id INT NOT NULL,
  to_warehouse_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'completed',
  transferred_by INT NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_transfer_qty CHECK (quantity > 0),
  CONSTRAINT chk_transfer_status CHECK (status IN ('completed', 'cancelled')),
  CONSTRAINT fk_st_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_st_from FOREIGN KEY (from_warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_st_to FOREIGN KEY (to_warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_st_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_st_user FOREIGN KEY (transferred_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 18. inventory_transactions (Tenant-scoped, optional warehouse link)
CREATE TABLE inventory_transactions (
  transaction_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  product_id INT NOT NULL,
  warehouse_id INT NULL,
  user_id INT NULL,
  transaction_type VARCHAR(20) NOT NULL,
  quantity_change INT NOT NULL,
  previous_stock INT NOT NULL,
  new_stock INT NOT NULL,
  reference_type VARCHAR(50) NULL,
  reference_id INT NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_inv_type CHECK (
    transaction_type IN (
      'IN',
      'OUT',
      'ADJUSTMENT',
      'RESERVE',
      'RELEASE',
      'DAMAGED',
      'RETURNED',
      'TRANSFER_OUT',
      'TRANSFER_IN'
    )
  ),
  CONSTRAINT chk_inv_new_stock CHECK (new_stock >= 0),
  CONSTRAINT fk_inv_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_inv_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_inv_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_inv_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 19. quotations (Module 4 Sales Pipeline)
CREATE TABLE quotations (
  quotation_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  quotation_number VARCHAR(40) NOT NULL,
  customer_id INT NOT NULL,
  employee_id INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  discount_status VARCHAR(20) NOT NULL DEFAULT 'not_required',
  subtotal_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  valid_until DATE NOT NULL,
  approved_by INT NULL,
  converted_order_id INT NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_quotation_num UNIQUE (organization_id, quotation_number),
  CONSTRAINT chk_quot_status CHECK (
    status IN (
      'draft',
      'sent',
      'approved',
      'rejected',
      'expired',
      'converted'
    )
  ),
  CONSTRAINT chk_quot_disc_status CHECK (
    discount_status IN (
      'not_required',
      'pending',
      'approved',
      'rejected'
    )
  ),
  CONSTRAINT chk_quot_total CHECK (total_amount >= 0),
  CONSTRAINT fk_quot_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_quot_cust FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_quot_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_quot_approver FOREIGN KEY (approved_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 20. quotation_items (Module 4)
CREATE TABLE quotation_items (
  quotation_item_id INT AUTO_INCREMENT PRIMARY KEY,
  quotation_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  CONSTRAINT chk_qi_qty CHECK (quantity > 0),
  CONSTRAINT chk_qi_price CHECK (unit_price >= 0),
  CONSTRAINT fk_qi_quot FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_qi_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 21. orders (Tenant-scoped + Fulfillment, Commission & Quotation link)
CREATE TABLE orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  order_number VARCHAR(40) NOT NULL,
  idempotency_key VARCHAR(100) NULL,
  quotation_id INT NULL,
  customer_id INT NOT NULL,
  employee_id INT NOT NULL,
  order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  fulfillment_status VARCHAR(30) NOT NULL DEFAULT 'pending',
  subtotal_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  commission_rate DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  commission_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_order_number UNIQUE (organization_id, order_number),
  CONSTRAINT uq_org_idempotency UNIQUE (organization_id, idempotency_key),
  CONSTRAINT chk_orders_subtotal CHECK (subtotal_amount >= 0),
  CONSTRAINT chk_orders_discount CHECK (discount_amount >= 0),
  CONSTRAINT chk_orders_total CHECK (total_amount >= 0),
  CONSTRAINT chk_orders_status CHECK (
    status IN (
      'pending',
      'processing',
      'completed',
      'cancelled'
    )
  ),
  CONSTRAINT chk_orders_fulfill CHECK (
    fulfillment_status IN (
      'pending',
      'partially_fulfilled',
      'fulfilled',
      'backordered',
      'cancelled'
    )
  ),
  CONSTRAINT fk_orders_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_orders_quot FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_orders_employee FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 22. order_items (With partial fulfillment & backorder tracking)
CREATE TABLE order_items (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  fulfilled_quantity INT NOT NULL DEFAULT 0,
  backordered_quantity INT NOT NULL DEFAULT 0,
  unit_price DECIMAL(10, 2) NOT NULL,
  CONSTRAINT chk_order_items_qty CHECK (quantity > 0),
  CONSTRAINT chk_order_items_fulfilled CHECK (fulfilled_quantity >= 0),
  CONSTRAINT chk_order_items_backordered CHECK (backordered_quantity >= 0),
  CONSTRAINT chk_order_items_price CHECK (unit_price >= 0),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 23. order_status_history (Module 4)
CREATE TABLE order_status_history (
  status_history_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  order_id INT NOT NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  changed_by INT NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_osh_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_osh_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_osh_user FOREIGN KEY (changed_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 24. tax_rates (Module 6 Finance)
CREATE TABLE tax_rates (
  tax_rate_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  tax_name VARCHAR(80) NOT NULL,
  rate_percent DECIMAL(5, 2) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_tax_name UNIQUE (organization_id, tax_name),
  CONSTRAINT chk_tax_rate CHECK (
    rate_percent >= 0
    AND rate_percent <= 100
  ),
  CONSTRAINT fk_tax_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 25. invoices (Module 4 & Module 6)
CREATE TABLE invoices (
  invoice_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  invoice_number VARCHAR(40) NOT NULL,
  order_id INT NOT NULL,
  customer_id INT NOT NULL,
  tax_rate_id INT NULL,
  subtotal_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
  issued_at DATE NOT NULL,
  due_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_invoice_num UNIQUE (organization_id, invoice_number),
  CONSTRAINT uq_invoice_order UNIQUE (order_id),
  CONSTRAINT chk_inv_status CHECK (
    status IN (
      'unpaid',
      'partially_paid',
      'paid',
      'overdue',
      'void'
    )
  ),
  CONSTRAINT chk_inv_amounts CHECK (
    total_amount >= 0
    AND paid_amount >= 0
  ),
  CONSTRAINT fk_invc_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_invc_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_invc_cust FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_invc_tax FOREIGN KEY (tax_rate_id) REFERENCES tax_rates(tax_rate_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 26. payments (Tenant-scoped)
CREATE TABLE payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  order_id INT NOT NULL,
  payment_reference VARCHAR(100) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  payment_method VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  paid_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_payment_ref UNIQUE (organization_id, payment_reference),
  CONSTRAINT chk_payments_amount CHECK (amount > 0),
  CONSTRAINT chk_payments_method CHECK (
    payment_method IN ('card', 'upi', 'bank_transfer', 'cash')
  ),
  CONSTRAINT chk_payments_status CHECK (
    status IN ('pending', 'success', 'failed', 'refunded')
  ),
  CONSTRAINT fk_payments_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 27. refunds (Module 6 Finance)
CREATE TABLE refunds (
  refund_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  payment_id INT NOT NULL,
  order_id INT NOT NULL,
  refund_reference VARCHAR(100) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  reason VARCHAR(255) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'completed',
  processed_by INT NULL,
  refunded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_refund_ref UNIQUE (organization_id, refund_reference),
  CONSTRAINT chk_refund_amount CHECK (amount > 0),
  CONSTRAINT chk_refund_status CHECK (status IN ('completed', 'pending', 'failed')),
  CONSTRAINT fk_ref_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ref_payment FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ref_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ref_user FOREIGN KEY (processed_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 28. expense_categories (Module 6 Finance)
CREATE TABLE expense_categories (
  expense_category_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  category_name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_exp_cat UNIQUE (organization_id, category_name),
  CONSTRAINT fk_expcat_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 29. expenses (Module 6 Finance)
CREATE TABLE expenses (
  expense_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  expense_category_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  expense_date DATE NOT NULL,
  recorded_by INT NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_expense_amount CHECK (amount > 0),
  CONSTRAINT fk_exp_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_exp_cat FOREIGN KEY (expense_category_id) REFERENCES expense_categories(expense_category_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_exp_user FOREIGN KEY (recorded_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- 30. employee_targets (Tenant-scoped)
CREATE TABLE employee_targets (
  target_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  employee_id INT NOT NULL,
  target_month CHAR(7) NOT NULL,
  target_amount DECIMAL(12, 2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_target_amount CHECK (target_amount > 0),
  CONSTRAINT uq_employee_target_month UNIQUE (employee_id, target_month),
  CONSTRAINT fk_targets_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_targets_employee FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE = InnoDB;
-- 31. suppliers (Module 7 Procurement)
CREATE TABLE suppliers (
  supplier_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  supplier_name VARCHAR(150) NOT NULL,
  contact_name VARCHAR(120) NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NULL,
  city VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_supplier_email UNIQUE (organization_id, email),
  CONSTRAINT chk_supplier_status CHECK (status IN ('active', 'inactive')),
  CONSTRAINT fk_sup_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 32. purchase_orders (Module 7 Procurement)
CREATE TABLE purchase_orders (
  purchase_order_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  po_number VARCHAR(40) NOT NULL,
  supplier_id INT NOT NULL,
  warehouse_id INT NOT NULL,
  created_by INT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_approval',
  approval_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  expected_delivery_date DATE NULL,
  supplier_invoice_number VARCHAR(80) NULL,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
  paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_org_po_number UNIQUE (organization_id, po_number),
  CONSTRAINT chk_po_status CHECK (status IN ('draft', 'pending_approval', 'approved', 'partially_received', 'received', 'cancelled')),
  CONSTRAINT chk_po_approval CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  CONSTRAINT chk_po_payment CHECK (payment_status IN ('unpaid', 'partially_paid', 'paid')),
  CONSTRAINT chk_po_amounts CHECK (total_amount >= 0 AND paid_amount >= 0),
  CONSTRAINT fk_po_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_po_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_po_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_po_user FOREIGN KEY (created_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE = InnoDB;
-- 33. purchase_order_items (Module 7 Procurement)
CREATE TABLE purchase_order_items (
  po_item_id INT AUTO_INCREMENT PRIMARY KEY,
  purchase_order_id INT NOT NULL,
  product_id INT NOT NULL,
  ordered_quantity INT NOT NULL,
  received_quantity INT NOT NULL DEFAULT 0,
  unit_cost DECIMAL(10, 2) NOT NULL,
  CONSTRAINT chk_poi_qty CHECK (ordered_quantity > 0 AND received_quantity >= 0),
  CONSTRAINT chk_poi_cost CHECK (unit_cost >= 0),
  CONSTRAINT fk_poi_po FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_poi_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 34. goods_receipts (Module 7 Procurement)
CREATE TABLE goods_receipts (
  receipt_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  purchase_order_id INT NOT NULL,
  po_item_id INT NOT NULL,
  product_id INT NOT NULL,
  warehouse_id INT NOT NULL,
  quantity_received INT NOT NULL,
  received_by INT NULL,
  notes VARCHAR(255) NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_gr_qty CHECK (quantity_received > 0),
  CONSTRAINT fk_gr_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_gr_po FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_gr_poi FOREIGN KEY (po_item_id) REFERENCES purchase_order_items(po_item_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_gr_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_gr_wh FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_gr_user FOREIGN KEY (received_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE = InnoDB;
-- 35. approval_workflows (Module 8 Approvals)
CREATE TABLE approval_workflows (
  workflow_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  workflow_name VARCHAR(120) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  min_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  required_levels INT NOT NULL DEFAULT 1,
  sla_hours INT NOT NULL DEFAULT 24,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_wf_entity CHECK (entity_type IN ('discount', 'purchase_order', 'leave_request', 'refund', 'stock_adjustment', 'department_transfer')),
  CONSTRAINT chk_wf_levels CHECK (required_levels >= 1 AND required_levels <= 5),
  CONSTRAINT chk_wf_sla CHECK (sla_hours >= 1),
  CONSTRAINT fk_wf_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;
-- 36. approval_requests (Module 8 Approvals)
CREATE TABLE approval_requests (
  request_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  workflow_id INT NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id INT NOT NULL,
  requested_by INT NOT NULL,
  current_level INT NOT NULL DEFAULT 1,
  required_levels INT NOT NULL DEFAULT 1,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  delegated_to INT NULL,
  due_at DATETIME NOT NULL,
  reason VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_ar_status CHECK (status IN ('pending', 'approved', 'rejected', 'escalated', 'cancelled')),
  CONSTRAINT chk_ar_levels CHECK (current_level >= 1 AND required_levels >= 1),
  CONSTRAINT fk_ar_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ar_wf FOREIGN KEY (workflow_id) REFERENCES approval_workflows(workflow_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ar_req_by FOREIGN KEY (requested_by) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_ar_del_to FOREIGN KEY (delegated_to) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE = InnoDB;
-- 37. approval_actions (Module 8 Approvals)
CREATE TABLE approval_actions (
  action_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  request_id INT NOT NULL,
  level_number INT NOT NULL,
  actor_user_id INT NULL,
  action VARCHAR(20) NOT NULL,
  comment VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_aa_action CHECK (action IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'DELEGATED', 'ESCALATED')),
  CONSTRAINT fk_aa_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_aa_req FOREIGN KEY (request_id) REFERENCES approval_requests(request_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_aa_actor FOREIGN KEY (actor_user_id) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE = InnoDB;
-- 38. audit_logs (Tenant-scoped)
CREATE TABLE audit_logs (
  audit_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NULL,
  user_id INT NULL,
  action VARCHAR(50) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_org FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON UPDATE CASCADE ON DELETE
  SET NULL,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE
  SET NULL
) ENGINE = InnoDB;
-- ============================================================================
-- COMPOSITE TENANT INDEXES FOR QUERY OPTIMIZATION
-- ============================================================================
CREATE INDEX idx_dept_org ON departments(organization_id);
CREATE INDEX idx_emp_org_dept_sal ON employees(organization_id, department_id, salary);
CREATE INDEX idx_emp_org_manager ON employees(organization_id, manager_id);
CREATE INDEX idx_emp_org_status ON employees(organization_id, status, deleted_at);
CREATE INDEX idx_sal_hist_org_emp ON employee_salary_history(organization_id, employee_id, effective_date);
CREATE INDEX idx_emp_hist_org_emp ON employee_employment_history(organization_id, employee_id, created_at);
CREATE INDEX idx_att_org_date ON employee_attendance(organization_id, attendance_date, status);
CREATE INDEX idx_leave_org_status ON leave_requests(organization_id, status, start_date);
CREATE INDEX idx_users_org_role ON users(organization_id, role_id);
CREATE INDEX idx_cust_org_city ON customers(organization_id, city);
CREATE INDEX idx_leads_org_status ON leads(organization_id, status, assigned_to);
CREATE INDEX idx_int_org_followup ON customer_interactions(organization_id, next_followup_at);
CREATE INDEX idx_prod_org_cat_stock ON products(organization_id, category_id, stock_quantity);
CREATE INDEX idx_inv_org_prod ON inventory_transactions(organization_id, product_id, created_at);
CREATE INDEX idx_orders_org_cust ON orders(organization_id, customer_id);
CREATE INDEX idx_orders_org_emp ON orders(organization_id, employee_id);
CREATE INDEX idx_orders_org_date_status ON orders(organization_id, order_date, status);
CREATE INDEX idx_order_items_order_prod ON order_items(order_id, product_id);
CREATE INDEX idx_pay_org_order_status ON payments(organization_id, order_id, status);
CREATE INDEX idx_targets_org_month ON employee_targets(organization_id, target_month);
CREATE INDEX idx_wh_org ON warehouses(organization_id);
CREATE INDEX idx_whs_org_prod ON warehouse_stock(organization_id, product_id);
CREATE INDEX idx_st_org_prod ON stock_transfers(organization_id, product_id, created_at);
CREATE INDEX idx_quot_org_status ON quotations(organization_id, status, valid_until);
CREATE INDEX idx_osh_org_order ON order_status_history(organization_id, order_id, created_at);
CREATE INDEX idx_invc_org_status ON invoices(organization_id, status, due_date);
CREATE INDEX idx_ref_org_pay ON refunds(organization_id, payment_id, order_id);
CREATE INDEX idx_exp_org_date ON expenses(
  organization_id,
  expense_date,
  expense_category_id
);
CREATE INDEX idx_sup_org_status ON suppliers(organization_id, status);
CREATE INDEX idx_po_org_sup_status ON purchase_orders(organization_id, supplier_id, status);
CREATE INDEX idx_gr_org_po ON goods_receipts(organization_id, purchase_order_id);
CREATE INDEX idx_wf_org_entity ON approval_workflows(organization_id, entity_type, is_active);
CREATE INDEX idx_ar_org_status_due ON approval_requests(organization_id, status, due_at);
CREATE INDEX idx_aa_req_level ON approval_actions(request_id, level_number);
CREATE INDEX idx_audit_org_entity ON audit_logs(organization_id, entity_type, created_at);
-- ============================================================================
-- ANALYTICAL VIEWS (TENANT-AWARE)
-- ============================================================================
CREATE VIEW monthly_sales_report AS
SELECT o.organization_id,
  DATE_FORMAT(o.order_date, '%Y-%m') AS sales_month,
  COUNT(DISTINCT o.order_id) AS total_orders,
  COUNT(DISTINCT o.customer_id) AS unique_customers,
  COALESCE(SUM(o.subtotal_amount), 0.00) AS gross_revenue,
  COALESCE(SUM(o.discount_amount), 0.00) AS total_discounts,
  COALESCE(SUM(o.total_amount), 0.00) AS total_revenue,
  COALESCE(ROUND(AVG(o.total_amount), 2), 0.00) AS avg_order_value
FROM orders o
WHERE o.status <> 'cancelled'
  AND o.deleted_at IS NULL
GROUP BY o.organization_id,
  DATE_FORMAT(o.order_date, '%Y-%m');
CREATE VIEW employee_performance_summary AS
SELECT e.organization_id,
  e.employee_id,
  e.employee_name,
  d.department_name,
  DATE_FORMAT(o.order_date, '%Y-%m') AS sales_month,
  COUNT(DISTINCT o.order_id) AS orders_count,
  COALESCE(SUM(o.total_amount), 0.00) AS actual_sales,
  COALESCE(t.target_amount, 0.00) AS target_amount
FROM employees e
  LEFT JOIN departments d ON e.department_id = d.department_id
  LEFT JOIN orders o ON e.employee_id = o.employee_id
  AND o.status <> 'cancelled'
  AND o.deleted_at IS NULL
  LEFT JOIN employee_targets t ON e.employee_id = t.employee_id
  AND DATE_FORMAT(o.order_date, '%Y-%m') = t.target_month
WHERE e.deleted_at IS NULL
GROUP BY e.organization_id,
  e.employee_id,
  e.employee_name,
  d.department_name,
  DATE_FORMAT(o.order_date, '%Y-%m'),
  t.target_amount;