const categoryService = require('../services/category.service');
const asyncHandler = require('../utils/asyncHandler');

const getCategories = asyncHandler(async (_req, res) => {
  const categories = await categoryService.getCategories();
  res.json({
    success: true,
    data: categories
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body, req.user?.userId, req.ip);
  res.status(201).json({
    success: true,
    data: category
  });
});

module.exports = {
  getCategories,
  createCategory
};
