const express = require('express');
const analyticsController = require('../controllers/analytics.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate, authorize('admin', 'manager', 'analyst'));

router.get('/monthly-sales', analyticsController.getMonthlySales);
router.get('/employee-rankings', analyticsController.getEmployeeRankings);
router.get('/employee-performance', analyticsController.getEmployeePerformance);
router.get('/department-performance', analyticsController.getDepartmentPerformance);

module.exports = router;
