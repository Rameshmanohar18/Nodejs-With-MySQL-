const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, req.ip);
  res.status(201).json({
    success: true,
    data: result
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req.ip);
  res.json({
    success: true,
    data: result
  });
});

const logout = asyncHandler(async (req, res) => {
  const result = await authService.logout(req.user.organizationId, req.user.userId, req.ip);
  res.json({
    success: true,
    message: 'Logged out successfully.',
    data: result
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getUserById(req.user.userId, req.user.organizationId);
  res.json({
    success: true,
    data: user
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const users = await authService.getUsers(req.user.organizationId);
  res.json({
    success: true,
    data: users
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') {
    throw new AppError(400, 'isActive must be a boolean.');
  }
  const user = await authService.updateUserStatus(
    req.user.organizationId,
    req.params.id,
    req.body.isActive,
    req.user.userId,
    req.ip
  );
  res.json({
    success: true,
    data: user
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  if (!req.body.roleName || typeof req.body.roleName !== 'string') {
    throw new AppError(400, 'roleName is required.');
  }
  const user = await authService.updateUserRole(
    req.user.organizationId,
    req.params.id,
    req.body.roleName.trim(),
    req.user.userId,
    req.ip
  );
  res.json({
    success: true,
    data: user
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  getUsers,
  updateUserStatus,
  updateUserRole
};
