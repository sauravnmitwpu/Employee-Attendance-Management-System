import { Router } from 'express';
import Attendance from '../models/Attendance.js';
import User from '../models/User.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { getBusinessToday, isValidDateFormat } from '../utils/date.js';

const router = Router();

// POST /api/attendance/check-in
router.post('/check-in', authenticateToken, async (req, res) => {
  try {
    const employeeId = req.user._id;
    const businessDate = getBusinessToday();

    // Check if employee is active
    const employee = await User.findById(employeeId);
    if (!employee || !employee.active) {
      return res.status(403).json({ success: false, message: 'Inactive employee account cannot check in' });
    }

    // Check if already checked in
    const existing = await Attendance.findOne({ employee: employeeId, date: businessDate });
    if (existing) {
      return res.status(409).json({ success: false, message: `Employee is already checked in for today (${businessDate})` });
    }

    const attendance = await Attendance.create({
      employee: employeeId,
      date: businessDate,
      checkIn: new Date(),
      status: 'present'
    });

    const populated = await Attendance.findById(attendance._id).populate('employee', 'name email department');

    res.status(201).json({
      success: true,
      message: `Checked in successfully for ${businessDate}`,
      attendance: populated
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Employee is already checked in for today' });
    }
    res.status(500).json({ success: false, message: error.message || 'Check-in failed' });
  }
});

// POST /api/attendance/check-out
router.post('/check-out', authenticateToken, async (req, res) => {
  try {
    const employeeId = req.user._id;
    const businessDate = getBusinessToday();

    const record = await Attendance.findOne({ employee: employeeId, date: businessDate });
    if (!record) {
      return res.status(400).json({ success: false, message: `Cannot check out: No active check-in found for today (${businessDate})` });
    }

    if (record.checkOut) {
      return res.status(409).json({ success: false, message: 'Employee has already checked out for today' });
    }

    const checkOutTime = new Date();
    const diffMs = checkOutTime.getTime() - record.checkIn.getTime();
    const hours = Math.max(0, +(diffMs / (1000 * 60 * 60)).toFixed(2));

    record.checkOut = checkOutTime;
    record.workingHours = hours;
    record.status = 'completed';
    await record.save();

    const populated = await Attendance.findById(record._id).populate('employee', 'name email department');

    res.json({
      success: true,
      message: `Checked out successfully for ${businessDate}. Total hours: ${hours} hrs`,
      attendance: populated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Check-out failed' });
  }
});

// GET /api/attendance/status
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const employeeId = req.user._id;
    const businessDate = getBusinessToday();

    const record = await Attendance.findOne({ employee: employeeId, date: businessDate });

    let status = 'not_checked_in';
    if (record) {
      status = record.checkOut ? 'completed' : 'checked_in';
    }

    res.json({
      success: true,
      businessDate,
      status,
      record
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to get attendance status' });
  }
});

// GET /api/attendance/history
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const { employeeId, date, startDate, endDate } = req.query;
    const query = {};

    if (req.user.role === 'admin') {
      if (employeeId && employeeId !== 'all') {
        query.employee = employeeId;
      }
    } else {
      query.employee = req.user._id;
    }

    if (date) {
      if (!isValidDateFormat(date)) return res.status(400).json({ success: false, message: 'Invalid date format' });
      query.date = date;
    } else if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        if (!isValidDateFormat(startDate)) return res.status(400).json({ success: false, message: 'Invalid startDate' });
        query.date.$gte = startDate;
      }
      if (endDate) {
        if (!isValidDateFormat(endDate)) return res.status(400).json({ success: false, message: 'Invalid endDate' });
        query.date.$lte = endDate;
      }
    }

    const history = await Attendance.find(query)
      .populate('employee', 'name email department role active')
      .sort({ date: -1, checkIn: -1 });

    res.json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch attendance history' });
  }
});

// GET /api/attendance/today (Admin only)
router.get('/today', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const today = getBusinessToday();
    const records = await Attendance.find({ date: today }).populate('employee', 'name email department');
    const totalActive = await User.countDocuments({ active: true, role: 'employee' });

    const checkedInTotal = records.length;
    const completedCheckout = records.filter(r => r.checkOut !== null).length;
    const currentlyCheckedIn = records.filter(r => r.checkOut === null).length;

    res.json({
      success: true,
      date: today,
      stats: {
        totalActiveEmployees: totalActive,
        checkedInTotal,
        currentlyCheckedIn,
        completedCheckout,
        notReportedYet: Math.max(0, totalActive - checkedInTotal)
      },
      records
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch today attendance' });
  }
});

export default router;
