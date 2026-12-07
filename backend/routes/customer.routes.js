const express = require('express');
const customerController = require('../controllers/customer.controller');
const { validateCustomerBody } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/inactive', customerController.getInactiveCustomers);
router.get('/', customerController.getCustomers);
router.post('/', validateCustomerBody, customerController.createCustomer);

module.exports = router;
