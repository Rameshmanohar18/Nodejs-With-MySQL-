const productService = require('../services/product.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getProducts = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { category } = req.query;

  const result = await productService.getProducts({ page, limit, offset, category });
  res.json({
    success: true,
    data: result.products,
    pagination: result.pagination
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  res.status(201).json({
    success: true,
    data: product
  });
});

const getTopSellingProducts = asyncHandler(async (req, res) => {
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'limit must be an integer between 1 and 100.');
  }

  const products = await productService.getTopSellingProducts({ limit });
  res.json({
    success: true,
    data: products
  });
});

module.exports = {
  getProducts,
  createProduct,
  getTopSellingProducts
};
