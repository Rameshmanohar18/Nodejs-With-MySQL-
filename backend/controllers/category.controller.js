const categoryService = require('../services/category.service');
const asyncHandler = require('../utils/asyncHandler');

const getCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.getCategories(req.user.organizationId);
  res.json({ success: true, data: categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: category });
});

module.exports = {
  getCategories,
  createCategory
};
