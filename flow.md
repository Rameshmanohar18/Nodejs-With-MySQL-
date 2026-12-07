Sure da! 🔥 Let's take this beyond a normal Sales Management API. I want you to treat this as a **serious backend engineering capstone project** that challenges you with SQL, Node.js, database architecture, real-world business logic, concurrency, security and performance.

The previous requirements covered the functional modules. Now we'll add the deeper requirements that make the application production-oriented.

# **Sales & Employee Analytics API — Advanced Requirements V2**

**Project expansion**

Advanced V2

# **Enterprise Sales Intelligence Platform**

A multi-user business platform for managing an organization's employees, customers, inventory, orders, payments, targets, financial reports and operational analytics.

# **18**

Target database tables

# **60+**

Target API endpoints

# **12**

Business modules

# **100+**

SQL scenarios

These are project targets, not automatically completed features.

## **1. Add multi-tenant organization management**

This is a major upgrade.

Instead of building an application for one company, allow multiple companies to use the same platform while keeping their data isolated.

**New table:&#x20;**`organizations`

Requirements:

1. Register a new organization.
2. Create an organization administrator.
3. Assign employees to an organization.
4. Maintain organization-specific departments.
5. Maintain organization-specific customers.
6. Restrict users to their own organization's records.
7. Prevent cross-organization data access.
8. Generate organization-specific reports.
9. Support organization activation and suspension.
10. Track organization-level usage.

SQL concepts:

- Composite indexes.
- Composite unique constraints.
- Multi-column filtering.
- JOINs with tenant IDs.
- Transactions.
- Data isolation.

**Example:** Organization A must never be able to retrieve Organization B's customer records, even if it guesses a valid customer ID.

## **2. Advanced employee and HR management**

Add these requirements:

- Employee onboarding.
- Employee offboarding.
- Department transfers.
- Manager reassignment.
- Employee employment history.
- Salary revision history.
- Employee attendance.
- Leave requests and approval.
- Employee status history.
- Department transfer reports.
- Employees with no assigned department.
- Manager hierarchy with multiple levels.

New tables:

- `employee_salary_history`
- `employee_attendance`
- `leave_requests`

SQL challenges:

- Recursive CTE.
- LAG and LEAD.
- Date and time calculations.
- Conditional aggregation.
- Historical data queries.
- Self joins.

## **3. Advanced CRM requirements**

Upgrade customer management into a proper CRM module.

[ByteBit Software Design | Odoo Partner & IT Solutions in UAE](https://images.openai.com/static-rsc-4/Nf4I8CbieFvKv4hqxLrzthpuxGL5ojhbvjkguMExZqpEHHk9zh1NA75iQYwPbSuhjSUzUXojsnIv46O_BIpfz0ahJCY2rAjIIyKf5meGx7RFKGZYDJ_gUFhnYqZNcdY4Ui-C2MEvQub07wloPr19KulnmNz9L6KfDq5V1m4oZI4?purpose=inline)

[bytebit.ae](https://bytebit.ae/products?utm_source=chatgpt.com)

New requirements:

1. Customer lead creation.
2. Lead assignment to sales employees.
3. Lead status tracking.
4. Follow-up scheduling.
5. Customer interaction history.
6. Lead conversion into customers.
7. Customer segmentation.
8. High-value customer identification.
9. Customer churn analysis.
10. Customer purchase frequency analysis.
11. Customer lifetime value calculation.
12. Customer acquisition reports.

New tables:

- `leads`
- `customer_interactions`

SQL challenges:

- GROUP BY and HAVING.
- CASE expressions.
- CTEs.
- Window functions.
- Date-based analytics.
- Correlated subqueries.

## **4. Advanced sales pipeline**

Don't limit sales to completed orders.

Add the complete lifecycle:

**Sales lifecycle**

1. Lead created
2. Lead assigned to employee
3. Quotation generated
4. Customer approves quotation
5. Sales order created
6. Inventory reserved
7. Payment processed
8. Order fulfilled
9. Invoice generated
10. Order completed

Additional requirements:

- Quotation creation and expiration.
- Discount approval workflow.
- Order cancellation rules.
- Partial order fulfillment.
- Backordered products.
- Partial payments.
- Refund processing.
- Sales commission calculations.
- Order status history.
- Invoice generation and tracking.

New tables:

- `quotations`
- `quotation_items`
- `invoices`
- `order_status_history`

SQL concepts:

- Transactions.
- JOINs across multiple tables.
- Aggregations.
- State transitions.
- Conditional updates.
- Financial calculations.

## **5. Advanced inventory and warehouse management**

[Warehouse Inventory Dashboard by UIGO UI/UX for UIGO Studio on Dribbble](https://images.openai.com/static-rsc-4/lU1UaNuwZ8a1x3rGqU_LjCg1h_sm_9kXykurrbmoxswV2NgrtdhUgYywP0oqkMW3zw--_lWfR-BPWP0eljDx6GSM6K3lqscwW4e2qE7F9oW118KQGAOU7LyB23K8LoShFC5joKn0ne-Ndv0nGSIxINiesJOEqt8LBITrjtiN06I?purpose=inline)

[dribbble.com](https://dribbble.com/shots/26156677-Warehouse-Inventory-Dashboard?utm_source=chatgpt.com)

Add multiple warehouses.

Requirements:

1. Create warehouses.
2. Assign products to warehouses.
3. Track stock by warehouse.
4. Transfer stock between warehouses.
5. Reserve stock for pending orders.
6. Release stock after cancellation.
7. Record damaged inventory.
8. Record returned inventory.
9. Generate stock valuation reports.
10. Identify stock discrepancies.
11. Maintain stock movement history.
12. Generate reorder recommendations.

New tables:

- `warehouses`
- `warehouse_stock`
- `stock_transfers`

SQL challenges:

- Transactions.
- Row-level locking.
- SUM and CASE.
- Aggregations across warehouses.
- Inventory reconciliation.
- Concurrency control.

**Important scenario:** Two customers try to purchase the same last available product simultaneously. Your system must prevent overselling.

## **6. Financial management and accounting**

This is another major upgrade. You'll learn how backend applications handle financial records without corrupting money-related data.

[Profit and Loss Dashboard for Finance Managers | Bold BI](https://images.openai.com/static-rsc-4/Q82a8L92w10hXUf7ZI3z6znVdpPLK0kEJqJ8ManBWA1fxQwcq0czyTujzGzl9jXY65oechDMObMVMlk25gVo8-zCREAcc6VtHVcrA6BaVxDVxGkNM5lWluZBH7oNAOycneHzrjg_nJezVhK_QI91-oW0NzyBDSXwTCLyFqABDIg?purpose=inline)

[boldbi.com](https://www.boldbi.com/dashboard-examples/finance/profit-and-loss-dashboard/?utm_source=chatgpt.com)

**Requirements**

1. Track customer payments.
2. Support partial payments.
3. Generate invoices.
4. Record refunds.
5. Track outstanding balances.
6. Record business expenses.
7. Calculate gross revenue.
8. Calculate net revenue.
9. Calculate gross profit.
10. Generate monthly profit and loss reports.
11. Calculate tax amounts.
12. Track overdue invoices.
13. Reconcile payment records.
14. Generate customer account statements.
15. Track payment gateway references.

New tables:

- `expenses`
- `expense_categories`
- `tax_rates`
- `refunds`

SQL concepts:

- Conditional aggregation.
- SUM and CASE.
- CTEs.
- Multi-table joins.
- Date functions.
- Financial reconciliation queries.

**Important business rule:** An order's total, its successful payments and its outstanding balance are different things. Don't calculate revenue by blindly summing every order or payment row.

## **7. Procurement and supplier management**

Your application should also support purchasing products from suppliers.

**Requirements**

- Create supplier profiles.
- Maintain supplier contact information.
- Create purchase orders.
- Add products to purchase orders.
- Track ordered quantities.
- Track received quantities.
- Support partial goods receipt.
- Track supplier invoices.
- Track supplier payments.
- Calculate supplier-wise purchase totals.
- Identify frequently purchased products.
- Maintain supplier performance history.

New tables:

- `suppliers`
- `purchase_orders`
- `purchase_order_items`
- `goods_receipts`

SQL concepts:

- One-to-many relationships.
- Many-to-many relationships.
- JOINs.
- GROUP BY and HAVING.
- Subqueries.
- Transactions.

## **8. Approval and workflow management**

Real business systems often require approvals before important actions are completed.

**Requirements**

1. Discount approval.
2. Purchase order approval.
3. Leave request approval.
4. Refund approval.
5. Stock adjustment approval.
6. Employee department transfer approval.
7. Multi-level approval.
8. Approval rejection with reasons.
9. Approval history.
10. Pending approval dashboard.
11. Approval delegation.
12. Automatic escalation for overdue approvals.

New tables:

- `approval_workflows`
- `approval_requests`
- `approval_actions`

SQL concepts:

- JOINs across workflow tables.
- Status-based aggregation.
- Recursive CTEs for hierarchical approvals.
- Transactions.
- Conditional updates.

Example:

An employee requests a 25% discount. The system must check the discount policy and send the request to an authorized manager before accepting the order.

## **9. Notification and background job management**

Not every operation should happen inside the HTTP request.

For example, generating a large monthly report or sending hundreds of notifications can take time.

**Requirements**

- Email notifications.
- Order confirmation notifications.
- Payment success and failure notifications.
- Low-stock alerts.
- Pending approval reminders.
- Scheduled monthly reports.
- Failed job tracking.
- Retry failed jobs.
- Prevent duplicate notification processing.
- Maintain notification history.

New tables:

- `notifications`
- `background_jobs` (optional if using a queue such as BullMQ with Redis)

Additional technology for this module:

- Redis.
- BullMQ.
- Node.js background workers.

This introduces queue processing, retries, job scheduling and asynchronous workloads.

## **10. Advanced analytics and business intelligence**

This should become the strongest SQL module in the entire project.

[Основы визуализации данных: виды, способы и инструменты построения графиков | Simulative](https://images.openai.com/static-rsc-4/ay2GAUferpTUsH7UaC8iPo6vAz1_Bf2Y0bphL_mRpMZaMgH83NvmDnB8aP30Tura0he2HGiB3IyjkaDWRoX-C3dlQ8Js0k_2aZ-T1HCkcQpUm22X-_xVnLObNhE8Fh2ghzOjp95OFOAxU6oreChXlW-gW07brNkfFRoDKumRQds?purpose=inline)

[simulative.ru](https://simulative.ru/blog/data-visualization?utm_source=chatgpt.com)

Build reports for the following scenarios:

| Report                   | Required analysis                    |
| ------------------------ | ------------------------------------ |
| Monthly revenue          | Monthly and yearly revenue           |
| Sales growth             | Current vs previous period           |
| Employee ranking         | Revenue ranking per department       |
| Customer lifetime value  | Total customer purchases             |
| Customer retention       | Repeat customer analysis             |
| Product performance      | Quantity and revenue                 |
| Inventory valuation      | Total stock value                    |
| Supplier performance     | Purchase and delivery analysis       |
| Profit analysis          | Revenue minus relevant costs         |
| Sales target achievement | Actual vs target                     |
| Lead conversion          | Leads converted to customers         |
| Payment reconciliation   | Orders vs received payments          |
| Customer segmentation    | High, medium and low-value customers |
| Employee productivity    | Sales per employee                   |
| Regional sales           | Sales by city or region              |

### **Advanced SQL challenges**

These are additional challenges I want you to solve:

1. Find the top three employees in every department.
2. Find the highest revenue-generating product in each category.
3. Find customers whose spending is above the overall average.
4. Find customers who purchased in three consecutive months.
5. Find products whose sales increased for three consecutive months.
6. Calculate a running monthly revenue total.
7. Calculate the percentage contribution of each product to total revenue.
8. Find employees who achieved their targets for three consecutive months.
9. Identify customers who purchased last year but not this year.
10. Find the median employee salary.
11. Find the longest gap between customer purchases.
12. Calculate the seven-day moving average of sales.
13. Identify the first and most recent order for each customer.
14. Find departments whose salary expenditure exceeds the company average.
15. Identify products with high stock but low sales.

This is the kind of SQL practice that moves you beyond basic interview queries.

## **11. Audit trail and data history**

Never assume that an important business record can simply be overwritten.

**Requirements**

- Record who created a record.
- Record who modified a record.
- Store creation and modification timestamps.
- Track employee salary changes.
- Track order status changes.
- Track inventory changes.
- Track payment status changes.
- Track user login activity.
- Record important administrative actions.
- Support investigation of historical changes.

Example audit record:

```
{
  "entity": "orders",
  "entityId": 1025,
  "action": "STATUS_UPDATED",
  "oldValue": "PENDING",
  "newValue": "COMPLETED",
  "performedBy": 12
}
```

Learn:

- Audit tables.
- Immutable historical records.
- Transactional audit logging.
- JSON columns where appropriate.
- Change history queries.

## **12. API integration and external services**

Make the backend capable of integrating with other systems.

**Requirements**

- Payment gateway integration using a sandbox.
- Email provider integration.
- File upload for invoices and documents.
- CSV customer import.
- CSV employee import.
- CSV sales report export.
- External API error handling.
- Webhook processing.
- Webhook signature verification.
- Idempotent webhook handling.
- Rate limiting.
- API request logging.

You'll learn how to integrate an Express application with external services without making the business logic dependent on a single provider.

# **13. Final expanded database blueprint**

Rather than adding every table immediately, organize the database into business domains.

Here is the proposed expanded table catalogue.

| Domain       | Tables                                                                 |
| ------------ | ---------------------------------------------------------------------- |
| Organization | organizations, departments, employees                                  |
| Identity     | users, roles                                                           |
| HR           | employee_salary_history, employee_attendance, leave_requests           |
| CRM          | customers, leads, customer_interactions                                |
| Product      | categories, products                                                   |
| Inventory    | warehouses, warehouse_stock, inventory_transactions, stock_transfers   |
| Sales        | quotations, quotation_items, orders, order_items, order_status_history |
| Payments     | payments, refunds, invoices                                            |
| Procurement  | suppliers, purchase_orders, purchase_order_items, goods_receipts       |
| Performance  | employee_targets                                                       |
| Finance      | expenses, expense_categories, tax_rates                                |
| Workflow     | approval_workflows, approval_requests, approval_actions                |
| Operations   | notifications, audit_logs                                              |

This is a larger schema than the original 13-table version. Some tables can be combined or omitted in Version 1. We'll finalize foreign keys and cardinalities before creating them.

# **14. Additional backend architecture requirements**

I also want you to understand more than the standard controller-service structure.

[Why you should use the Controller-Service-Repository pattern in Node.js? | by Smit Thakkar | Operations Research Bit | Apr, 2026 | Medium](https://images.openai.com/static-rsc-4/t78VGfumlW3qwWMy8oxt_AqRE6_Xi_FRjQj4HVDJRT0NuhLIproQHEk6we6fsYVvCzzXg98GdE6bnQCn8tdeNR9cP8FmCSlUndyqpA8eGbOnOyZ1pGbaS2gBd0ZSW4Ff8117QbH219wGAgleZWwgPtqxkr8dbw-rSyYIygyYUz8?purpose=inline)

[medium.com](https://medium.com/operations-research-bit/why-you-should-use-the-controller-service-repository-pattern-in-node-js-e18615d215f7?utm_source=chatgpt.com)

| Component    | Requirement                      |
| ------------ | -------------------------------- |
| Routes       | Endpoint definitions             |
| Controllers  | HTTP request and response        |
| Services     | Business logic                   |
| Repositories | Database access                  |
| Middleware   | Authentication and authorization |
| Validators   | Input validation                 |
| Config       | Environment and database setup   |
| Workers      | Background job execution         |
| Events       | Internal application events      |
| Utilities    | Reusable helper functions        |
| Tests        | Unit and integration testing     |

### **Architecture patterns to learn**

- Layered architecture.
- Repository pattern.
- Dependency injection fundamentals.
- Service-oriented design.
- Event-driven architecture.
- Modular monolith.
- Centralized exception handling.
- Database transaction management.

**My recommendation:** Start with a modular monolith. Don't split this into microservices just to make it look advanced. A well-designed monolith will teach you much more at this stage.

# **15. Non-functional requirements**

Functional requirements describe what your system does. Non-functional requirements describe how well it should work.

These are often overlooked by junior developers.

| Area            | Requirement                                  |
| --------------- | -------------------------------------------- |
| Performance     | Optimize frequently executed API queries     |
| Scalability     | Handle increasing records and requests       |
| Security        | Protect sensitive business information       |
| Reliability     | Handle failures without corrupting data      |
| Maintainability | Keep modules independent                     |
| Availability    | Provide health checks and failure visibility |
| Consistency     | Maintain correct transactional data          |
| Observability   | Record logs, errors and metrics              |
| Data integrity  | Enforce constraints at database level        |
| Compatibility   | Maintain stable API contracts                |

## **16. Production scenarios you must solve**

Here are 20 additional engineering challenges.

| #  | Scenario                                | Expected engineering solution           |
| -- | --------------------------------------- | --------------------------------------- |
| 1  | Duplicate order requests                | Idempotency key                         |
| 2  | Last product purchased simultaneously   | Row locking                             |
| 3  | Payment succeeds but response times out | Webhook reconciliation                  |
| 4  | Database connection drops               | Connection error handling               |
| 5  | Customer deleted with historical orders | Referential integrity and soft deletion |
| 6  | Report query takes 10 seconds           | EXPLAIN and indexing                    |
| 7  | Duplicate webhook event                 | Event idempotency                       |
| 8  | 100,000 records in API response         | Pagination                              |
| 9  | Two managers approve simultaneously     | Conditional state transition            |
| 10 | Employee changes department             | Transaction and history record          |
| 11 | Partial order cancellation              | Correct stock and financial adjustments |
| 12 | Refund after partial payment            | Refund limit validation                 |
| 13 | Database deadlock                       | Safe retry strategy                     |
| 14 | SQL injection attempt                   | Parameterized queries                   |
| 15 | User accesses another tenant            | Tenant authorization                    |
| 16 | Large CSV upload                        | Streaming and batch processing          |
| 17 | Background job fails                    | Retry and dead-letter handling          |
| 18 | Salary update fails midway              | Transaction and rollback                |
| 19 | Monthly report runs concurrently        | Consistent reporting strategy           |
| 20 | Schema change in production             | Backward-compatible migration           |

# **17. Testing requirements — Advanced level**

I want you to test not just whether the API works, but whether it behaves correctly under difficult conditions.

### **Unit testing**

Test individual functions:

- Salary calculation.
- Discount calculation.
- Tax calculation.
- Order total calculation.
- Stock availability.
- Customer lifetime value.
- Employee target achievement.

### **Integration testing**

Test complete workflows:

- Create employee → assign department → retrieve employee.
- Create customer → create order → add products.
- Create order → process payment → update order status.
- Cancel order → restore stock.
- Create refund → update payment records.
- Create lead → assign employee → convert to customer.

### **Negative testing**

Test:

- Invalid IDs.
- Missing fields.
- Duplicate emails.
- Duplicate payment references.
- Invalid foreign keys.
- Negative quantities.
- Insufficient stock.
- Invalid payment amounts.
- Unauthorized access.
- Database connection failures.

### **Load and performance testing**

Introduce:

- Concurrent API requests.
- Large database records.
- Multiple simultaneous purchases.
- Large report queries.
- Pagination performance tests.

Tools to explore: Jest, Supertest, Postman and k6.

# **18. DevOps and deployment requirements**

Once the backend works locally, learn how to prepare it for deployment.

| Technology                | What you'll learn                            |
| ------------------------- | -------------------------------------------- |
| Git/GitHub                | Version control and collaboration            |
| Docker                    | Containerize Node.js and MySQL               |
| Docker Compose            | Run application and database together        |
| GitHub Actions            | Automated testing and CI                     |
| AWS                       | Deploy backend and database                  |
| Nginx                     | Reverse proxy fundamentals                   |
| PM2                       | Node.js process management                   |
| Linux                     | Server administration                        |
| Environment configuration | Development, testing and production settings |

Don't start Kubernetes yet. First understand Docker, deployment and production debugging.

# **19. Complete project development roadmap**

The expanded requirements are now large enough that I recommend a 10–12 week project rather than trying to squeeze everything into six weeks.

## **12-week advanced roadmap**

Suggested pace: approximately 2 hours per day, with additional time for difficult modules.

### **01**

**Foundation**

Node.js, Express, MySQL, schema design, database relationships

### **02**

**SQL fundamentals**

CRUD, filtering, sorting, constraints and pagination

### **03**

**JOINs and aggregations**

Multi-table joins, GROUP BY, HAVING and reports

### **04**

**Subqueries**

Correlated queries, EXISTS, NOT EXISTS and derived tables

### **05**

**Advanced SQL**

Window functions, CTEs, recursive CTEs and analytical reports

### **06**

**Employee and CRM**

HR workflows, customer management, leads and follow-ups

### **07**

**Sales and inventory**

Orders, quotations, warehouses, stock reservations

### **08**

**Payments and finance**

Payments, refunds, invoices, reconciliation

### **09**

**Security and workflows**

JWT, RBAC, tenant isolation and approval workflows

### **10**

**Production engineering**

Transactions, concurrency, indexes and query optimization

### **11**

**Testing and integrations**

Automated tests, webhooks, queues and CSV processing

### **12**

**Deployment and review**

Docker, CI, deployment, documentation and mock interviews

# **20. How we'll measure your learning**

I don't want you to finish 60 endpoints and still struggle to write a correlated subquery.

We'll evaluate your skills through practical checkpoints.

| Assessment area                     | Target weight |
| ----------------------------------- | ------------- |
| SQL fundamentals and advanced SQL   | 30%           |
| Node.js and Express.js              | 20%           |
| Database design and engineering     | 15%           |
| Business logic and API architecture | 15%           |
| Security and production scenarios   | 10%           |
| Testing and deployment              | 10%           |
| **Total**                           | **100%**      |

At the end of every major phase, you'll receive:

1. A practical coding task.
2. SQL challenges without solutions.
3. A real-world debugging scenario.
4. An interview-style technical round.
5. A score out of 10 with corrections.

# **21. My recommendation: Build it in three releases**

One caution, da: this is now a fairly large enterprise-style application. If we implement everything immediately, you'll spend more time managing complexity than learning.

So we'll divide it into releases.

**Release 1 — Core backend**

Must complete

Build this first. This is your main SQL and Node.js training ground.

- Organization, employees and departments.
- Customers and products.
- Orders and order items.
- Payments.
- Employee targets.
- Authentication and roles.
- SQL fundamentals through window functions.
- Transactions, indexes and testing.

**Release 2 — Advanced business workflows**

Next

- Multi-tenancy.
- CRM and sales pipeline.
- Inventory and warehouses.
- Suppliers and procurement.
- Approval workflows.
- Finance and audit history.
- Advanced reports.

**Release 3 — Production engineering**

Stretch goal

- Redis and BullMQ.
- Background jobs.
- Webhooks and integrations.
- Advanced concurrency.
- Docker and CI/CD.
- Cloud deployment.
- Performance and load testing.

# **22. Final learning outcomes**

By the time you complete all three releases, your target capability should be:

# **Full-stack backend engineering foundation**

You should be able to independently:

- Design a complex relational database.
- Write basic, intermediate and advanced SQL.
- Build Node.js and Express.js applications.
- Develop REST APIs with clean architecture.
- Implement business workflows and transactions.
- Handle concurrency and data integrity.
- Optimize SQL queries.
- Implement secure authentication and authorization.
- Integrate background workers and external services.
- Test, debug, document and deploy backend applications.

**Your target professional direction:** Node.js Backend Developer / MERN Full Stack Developer with strong SQL and database engineering skills.

## **23. Let's finalize the additional requirements**

I recommend we lock the following decisions before expanding the database schema.

**1. Organization architecture**

Single organization

Multi-tenant — multiple organizations

**2. Inventory architecture**

Single warehouse

Multiple warehouses

**3. Finance complexity**

Basic payments and invoices

Advanced payments, refunds, expenses and reconciliation

**4. Background processing**

Add Redis and BullMQ in Release 3

Include background jobs from the beginning

**5. Deployment**

Local development only initially

Docker + CI/CD + cloud deployment

**6. Main learning priority**

SQL + MySQL mastery

Node.js backend engineering

Balanced SQL + Node.js + production engineering

Finalize advanced project requirements

My strongest recommendation is to prioritize SQL and Node.js equally, complete Release 1 properly, and then expand. **Depth first, breadth second.** That's how this becomes a genuinely valuable interview project rather than just a giant repository.