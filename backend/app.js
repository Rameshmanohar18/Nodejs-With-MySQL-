const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { testConnection } = require('./config/db');
const swaggerSpec = require('./config/swagger');
const requestLogger = require('./middlewares/logger.middleware');
const organizationRoutes = require('./routes/organization.routes');
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const employeeRoutes = require('./routes/employee.routes');
const hrRoutes = require('./routes/hr.routes');
const departmentRoutes = require('./routes/department.routes');
const customerRoutes = require('./routes/customer.routes');
const crmRoutes = require('./routes/crm.routes');
const categoryRoutes = require('./routes/category.routes');
const productRoutes = require('./routes/product.routes');
const orderRoutes = require('./routes/order.routes');
const salesRoutes = require('./routes/sales.routes');
const warehouseRoutes = require('./routes/warehouse.routes');
const financeRoutes = require('./routes/finance.routes');
const procurementRoutes = require('./routes/procurement.routes');
const approvalRoutes = require('./routes/approval.routes');
const paymentRoutes = require('./routes/payment.routes');
const targetRoutes = require('./routes/target.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const reportRoutes = require('./routes/report.routes');
const auditRoutes = require('./routes/audit.routes');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

async function healthHandler(_req, res) {
  try {
    await testConnection();
    res.json({
      success: true,
      status: 'ok',
      database: 'connected',
      message: 'API and MySQL are working!'
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'disconnected',
      message: err.message
    });
  }
}

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/organizations', organizationRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/hr', hrRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/procurement', procurementRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/targets', targetRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit-logs', auditRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
