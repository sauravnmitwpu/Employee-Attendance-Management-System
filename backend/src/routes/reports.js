import { Router } from 'express';
import Attendance from '../models/Attendance.js';
import User from '../models/User.js';
import Leave from '../models/Leave.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { getBusinessToday, isValidDateFormat, sanitizeCsvField } from '../utils/date.js';

const router = Router();

// GET /api/reports/dashboard-stats (Admin metrics)
router.get('/dashboard-stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const today = getBusinessToday();
    const activeEmployees = await User.find({ active: true, role: 'employee' }).select('department');
    const todayAttendance = await Attendance.find({ date: today }).populate('employee', 'department');
    const pendingLeaves = await Leave.countDocuments({ status: 'pending' });

    const checkedInToday = todayAttendance.length;
    const completedToday = todayAttendance.filter(a => a.checkOut !== null).length;
    const currentlyWorking = todayAttendance.filter(a => a.checkOut === null).length;

    const recentAttendanceDocs = await Attendance.find()
      .populate('employee', 'name department')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentLeaveDocs = await Leave.find()
      .populate('employee', 'name department')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentActivity = [
      ...recentAttendanceDocs.map(a => ({
        id: a._id,
        type: 'attendance',
        title: `${a.employee?.name || 'Employee'} ${a.checkOut ? 'checked out' : 'checked in'}`,
        timestamp: a.checkOut || a.checkIn,
        department: a.employee?.department || 'General',
        status: a.status
      })),
      ...recentLeaveDocs.map(l => ({
        id: l._id,
        type: 'leave',
        title: `${l.employee?.name || 'Employee'} requested ${l.leaveType} leave`,
        timestamp: l.createdAt,
        department: l.employee?.department || 'General',
        status: l.status
      }))
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 8);

    res.json({
      success: true,
      today,
      metrics: {
        totalActiveEmployees: activeEmployees.length,
        checkedInToday,
        currentlyWorking,
        completedToday,
        pendingLeavesCount: pendingLeaves,
        attendanceRate: activeEmployees.length > 0
          ? Math.round((checkedInToday / activeEmployees.length) * 100)
          : 0
      },
      recentActivity
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch dashboard metrics' });
  }
});

// GET /api/reports/employee-dashboard (Personal employee metrics)
router.get('/employee-dashboard', authenticateToken, async (req, res) => {
  try {
    const employeeId = req.user._id;
    const today = getBusinessToday();

    const todayRecord = await Attendance.findOne({ employee: employeeId, date: today });
    const currentMonthPrefix = today.substring(0, 7);
    const monthlyAttendance = await Attendance.find({
      employee: employeeId,
      date: { $regex: `^${currentMonthPrefix}` }
    });

    const totalMonthlyHours = monthlyAttendance.reduce((acc, curr) => acc + (curr.workingHours || 0), 0);
    const pendingLeaves = await Leave.countDocuments({ employee: employeeId, status: 'pending' });
    const approvedLeaves = await Leave.countDocuments({ employee: employeeId, status: 'approved' });

    res.json({
      success: true,
      today,
      todayRecord,
      metrics: {
        daysPresentThisMonth: monthlyAttendance.length,
        totalHoursThisMonth: +totalMonthlyHours.toFixed(1),
        pendingLeaves,
        approvedLeaves
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch personal stats' });
  }
});

// GET /api/reports/attendance (Filter & CSV)
router.get('/attendance', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, department, employeeId, format } = req.query;

    if (req.user.role !== 'admin' && employeeId !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Only administrators can export organization-wide reports' });
    }

    const query = {};
    if (employeeId && employeeId !== 'all') {
      query.employee = employeeId;
    } else if (req.user.role !== 'admin') {
      query.employee = req.user._id;
    }

    if (startDate || endDate) {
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

    let records = await Attendance.find(query)
      .populate('employee', 'name email department')
      .sort({ date: -1, checkIn: -1 });

    if (department && department !== 'all') {
      records = records.filter(r => r.employee?.department?.toLowerCase() === department.toLowerCase());
    }

    if (format === 'csv') {
      const headers = [
        'Employee Name',
        'Email Address',
        'Department',
        'Attendance Date',
        'Check-In (UTC)',
        'Check-Out (UTC)',
        'Working Hours',
        'Status'
      ];

      const csvRows = records.map(r => [
        sanitizeCsvField(r.employee?.name || 'N/A'),
        sanitizeCsvField(r.employee?.email || 'N/A'),
        sanitizeCsvField(r.employee?.department || 'N/A'),
        sanitizeCsvField(r.date),
        sanitizeCsvField(r.checkIn ? new Date(r.checkIn).toISOString() : 'N/A'),
        sanitizeCsvField(r.checkOut ? new Date(r.checkOut).toISOString() : 'In Progress'),
        sanitizeCsvField(r.workingHours !== undefined ? `${r.workingHours} hrs` : 'N/A'),
        sanitizeCsvField(r.status)
      ].join(','));

      const csvContent = [headers.join(','), ...csvRows].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="attendance_report.csv"`);
      return res.status(200).send(csvContent);
    }

    res.json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to generate report' });
  }
});

export default router;
