const express = require('express');
const productController = require('../controllers/product.controller');
const { validateProductBody } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/analytics/top-selling', productController.getTopSellingProducts);
router.get('/', productController.getProducts);
router.post('/', validateProductBody, productController.createProduct);

module.exports = router;
