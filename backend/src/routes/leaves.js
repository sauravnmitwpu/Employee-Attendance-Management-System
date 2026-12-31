import { Router } from 'express';
import Leave from '../models/Leave.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { isValidDateFormat } from '../utils/date.js';

const router = Router();

// POST /api/leaves
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, leaveType, reason } = req.body;
    const employeeId = req.user._id;

    if (!startDate || !isValidDateFormat(startDate)) {
      return res.status(400).json({ success: false, message: 'Valid startDate is required (YYYY-MM-DD)' });
    }
    if (!endDate || !isValidDateFormat(endDate)) {
      return res.status(400).json({ success: false, message: 'Valid endDate is required (YYYY-MM-DD)' });
    }
    if (startDate > endDate) {
      return res.status(400).json({ success: false, message: 'startDate cannot be after endDate' });
    }

    const validTypes = ['annual', 'sick', 'personal', 'unpaid'];
    if (!leaveType || !validTypes.includes(leaveType)) {
      return res.status(400).json({ success: false, message: `leaveType must be one of: ${validTypes.join(', ')}` });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Reason for leave is required' });
    }

    const leave = await Leave.create({
      employee: employeeId,
      startDate,
      endDate,
      leaveType,
      reason: reason.trim(),
      status: 'pending'
    });

    const populated = await Leave.findById(leave._id).populate('employee', 'name email department');

    res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully for approval',
      leave: populated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to submit leave' });
  }
});

// GET /api/leaves/my-leaves
router.get('/my-leaves', authenticateToken, async (req, res) => {
  try {
    const employeeId = req.user._id;
    const leaves = await Leave.find({ employee: employeeId })
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: leaves.length,
      leaves
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch personal leave requests' });
  }
});

// GET /api/leaves (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, employeeId } = req.query;
    const query = {};

    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query.status = status;
    }
    if (employeeId && employeeId !== 'all') {
      query.employee = employeeId;
    }

    const leaves = await Leave.find(query)
      .populate('employee', 'name email department')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: leaves.length,
      leaves
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch leave requests' });
  }
});

// PATCH /api/leaves/:id/status (Admin only)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reviewerComment } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be either "approved" or "rejected"' });
    }

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    leave.reviewerComment = reviewerComment || '';
    await leave.save();

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'name email department')
      .populate('reviewedBy', 'name email');

    res.json({
      success: true,
      message: `Leave request has been ${status}`,
      leave: populated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update leave request' });
  }
});

export default router;
