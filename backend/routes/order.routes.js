const express = require('express');
const orderController = require('../controllers/order.controller');
const { validateIdParam, validateOrderBody } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/analytics/monthly', orderController.getMonthlyRevenue);
router.get('/', orderController.getOrders);
router.post('/', validateOrderBody, orderController.createOrder);
router.get('/:id', validateIdParam('id'), orderController.getOrderById);

module.exports = router;
