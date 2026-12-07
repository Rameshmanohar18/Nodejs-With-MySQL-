const productService = require('../services/product.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getProducts = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { categoryId, category, search } = req.query;

  if (categoryId !== undefined && (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0)) {
    throw new AppError(400, 'categoryId must be a positive integer.');
  }

  const result = await productService.getProducts(req.user.organizationId, {
    page,
    limit,
    offset,
    categoryId,
    category,
    search
  });
  res.json({ success: true, data: result.products, pagination: result.pagination });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: product });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: product });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: product });
});

const adjustProductStock = asyncHandler(async (req, res) => {
  const result = await productService.adjustProductStock(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const getInventoryHistory = asyncHandler(async (req, res) => {
  const history = await productService.getInventoryHistory(
    req.user.organizationId,
    req.params.id
  );
  res.json({ success: true, data: history });
});

const getLowStockProducts = asyncHandler(async (req, res) => {
  const products = await productService.getLowStockProducts(req.user.organizationId);
  res.json({ success: true, data: products });
});

const getUnsoldProducts = asyncHandler(async (req, res) => {
  const products = await productService.getUnsoldProducts(req.user.organizationId);
  res.json({ success: true, data: products });
});

const getTopSellingProducts = asyncHandler(async (req, res) => {
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'limit must be an integer between 1 and 100.');
  }

  const products = await productService.getTopSellingProducts(req.user.organizationId, { limit });
  res.json({ success: true, data: products });
});

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  adjustProductStock,
  getInventoryHistory,
  getLowStockProducts,
  getUnsoldProducts,
  getTopSellingProducts
};
