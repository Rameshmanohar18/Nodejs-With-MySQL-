const express = require('express');
const hrController = require('../controllers/hr.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  attendanceValidation,
  leaveValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Attendance
router.post('/attendance', authorize('admin', 'manager'), attendanceValidation, hrController.recordAttendance);
router.get('/attendance/summary', authorize('admin', 'manager', 'analyst'), hrController.getAttendanceSummary);
router.get('/attendance', hrController.getAttendance);

// Leave requests
router.post('/leaves', leaveValidation, hrController.submitLeaveRequest);
router.get('/leaves', hrController.getLeaveRequests);
router.patch(
  '/leaves/:id/review',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  hrController.reviewLeaveRequest
);

module.exports = router;
