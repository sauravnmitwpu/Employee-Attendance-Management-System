import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Attendance, Leave, User } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';
import { getBusinessToday, isValidDateFormat, sanitizeCsvField } from '../utils/date.ts';

const router = Router();

// GET /api/reports/dashboard-stats (Admin summary)
router.get('/dashboard-stats', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const today = getBusinessToday();
    const sevenDaysAgoDate = new Date();
    sevenDaysAgoDate.setUTCDate(sevenDaysAgoDate.getUTCDate() - 6);
    const weekStart = sevenDaysAgoDate.toISOString().slice(0, 10);

    const [activeEmployees, todayAttendance, pendingLeavesCount, pendingRegularizationsCount, recentAtt, recentLeaves, weekAtt] =
      await Promise.all([
        User.find({ active: true, role: 'employee' }).select('name department').lean(),
        Attendance.find({ date: today }).populate('employee', 'name department avatarUrl').lean(),
        Leave.countDocuments({ status: 'pending' }),
        Attendance.countDocuments({ 'regularization.status': 'pending' }),
        Attendance.find()
          .populate('employee', 'name department')
          .sort({ updatedAt: -1 })
          .limit(6)
          .lean(),
        Leave.find()
          .populate('employee', 'name department')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        Attendance.find({ date: { $gte: weekStart, $lte: today } }).select('date isLate status').lean(),
      ]);

    const checkedInToday = todayAttendance.length;
    const completedToday = todayAttendance.filter((a) => a.checkOut !== null).length;
    const currentlyWorking = todayAttendance.filter((a) => a.checkOut === null).length;
    const lateToday = todayAttendance.filter((a) => a.isLate).length;

    const recentActivity = [
      ...recentAtt.map((a: any) => ({
        id: String(a._id),
        type: 'attendance',
        title: `${a.employee?.name || 'Employee'} ${a.checkOut ? 'completed shift' : 'checked in'}`,
        timestamp: (a.checkOut || a.checkIn || new Date()).toISOString(),
        department: a.employee?.department || 'General',
        status: a.isLate ? 'late' : a.status,
      })),
      ...recentLeaves.map((l: any) => ({
        id: String(l._id),
        type: 'leave',
        title: `${l.employee?.name || 'Employee'} requested ${l.leaveType} leave (${l.daysCount}d)`,
        timestamp: new Date(l.createdAt).toISOString(),
        department: l.employee?.department || 'General',
        status: l.status,
      })),
    ]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 8);

    // Department breakdown
    const departmentBreakdown: Record<string, { total: number; present: number }> = {};
    for (const emp of activeEmployees) {
      if (!departmentBreakdown[emp.department]) departmentBreakdown[emp.department] = { total: 0, present: 0 };
      departmentBreakdown[emp.department].total += 1;
    }
    for (const att of todayAttendance as any[]) {
      const dept = att.employee?.department;
      if (dept && departmentBreakdown[dept]) departmentBreakdown[dept].present += 1;
    }

    // 7-day trend array for chart
    const weeklyTrend: Array<{ date: string; label: string; present: number; late: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
      const matching = weekAtt.filter((a) => a.date === dateStr);
      weeklyTrend.push({
        date: dateStr,
        label: dayLabel,
        present: matching.length,
        late: matching.filter((a) => a.isLate).length,
      });
    }

    res.json({
      success: true,
      today,
      metrics: {
        totalActiveEmployees: activeEmployees.length,
        checkedInToday,
        currentlyWorking,
        completedToday,
        lateToday,
        pendingLeavesCount,
        pendingRegularizationsCount,
        attendanceRate: activeEmployees.length > 0 ? Math.round((checkedInToday / activeEmployees.length) * 100) : 0,
      },
      departmentBreakdown,
      weeklyTrend,
      recentActivity,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch dashboard metrics' });
  }
});

// GET /api/reports/employee-dashboard
router.get('/employee-dashboard', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.user!._id;
    const today = getBusinessToday();
    const currentMonthPrefix = today.substring(0, 7);

    const [todayRecord, allMyAttendance, allMyLeaves] = await Promise.all([
      Attendance.findOne({ employee: employeeId, date: today }).lean(),
      Attendance.find({ employee: employeeId }).sort({ date: -1 }).lean(),
      Leave.find({ employee: employeeId }).sort({ createdAt: -1 }).lean(),
    ]);

    const monthlyAttendance = allMyAttendance.filter((a) => a.date.startsWith(currentMonthPrefix));
    const totalMonthlyHours = monthlyAttendance.reduce((sum, curr) => sum + (curr.workingHours || 0), 0);
    const totalOvertimeHours = monthlyAttendance.reduce((sum, curr) => sum + (curr.overtimeHours || 0), 0);

    res.json({
      success: true,
      today,
      todayRecord: todayRecord ? { ...todayRecord, _id: String(todayRecord._id) } : null,
      metrics: {
        daysPresentThisMonth: monthlyAttendance.length,
        totalHoursThisMonth: Number(totalMonthlyHours.toFixed(1)),
        totalOvertimeThisMonth: Number(totalOvertimeHours.toFixed(1)),
        pendingLeaves: allMyLeaves.filter((l) => l.status === 'pending').length,
        approvedLeaves: allMyLeaves.filter((l) => l.status === 'approved').length,
      },
      recentAttendance: allMyAttendance.slice(0, 6).map((a) => ({ ...a, _id: String(a._id) })),
      recentLeaves: allMyLeaves.slice(0, 5).map((l) => ({ ...l, _id: String(l._id) })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch employee dashboard' });
  }
});

// GET /api/reports/attendance (JSON & formula-safe CSV export)
router.get('/attendance', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, department, employeeId, format } = req.query;

    if (req.user!.role !== 'admin' && employeeId !== req.user!._id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: Only administrators can export organization-wide reports',
      });
      return;
    }

    const filter: Record<string, any> = {};
    if (employeeId && typeof employeeId === 'string' && employeeId !== 'all') {
      if (mongoose.isValidObjectId(employeeId)) filter.employee = employeeId;
    } else if (req.user!.role !== 'admin') {
      filter.employee = req.user!._id;
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate && typeof startDate === 'string') {
        if (!isValidDateFormat(startDate)) {
          res.status(400).json({ success: false, message: 'Invalid startDate format (YYYY-MM-DD)' });
          return;
        }
        filter.date.$gte = startDate;
      }
      if (endDate && typeof endDate === 'string') {
        if (!isValidDateFormat(endDate)) {
          res.status(400).json({ success: false, message: 'Invalid endDate format (YYYY-MM-DD)' });
          return;
        }
        filter.date.$lte = endDate;
      }
    }

    let records = await Attendance.find(filter)
      .populate('employee', 'name email department avatarUrl')
      .sort({ date: -1, checkIn: -1 })
      .lean();

    if (department && typeof department === 'string' && department !== 'all') {
      records = records.filter(
        (r: any) => r.employee?.department?.toLowerCase() === department.toLowerCase()
      );
    }

    const formatted = records.map((r: any) => ({
      _id: String(r._id),
      employee: r.employee ? String(r.employee._id) : '',
      employeeDetails: r.employee
        ? {
            _id: String(r.employee._id),
            name: r.employee.name,
            email: r.employee.email,
            department: r.employee.department,
            avatarUrl: r.employee.avatarUrl || '',
          }
        : undefined,
      date: r.date,
      checkIn: r.checkIn instanceof Date ? r.checkIn.toISOString() : r.checkIn,
      checkOut: r.checkOut ? (r.checkOut instanceof Date ? r.checkOut.toISOString() : r.checkOut) : null,
      workingHours: r.workingHours ?? 0,
      overtimeHours: r.overtimeHours ?? 0,
      isLate: Boolean(r.isLate),
      lateMinutes: r.lateMinutes ?? 0,
      status: r.status,
    }));

    if (format === 'csv') {
      const headers = [
        'Employee Name',
        'Email Address',
        'Department',
        'Date',
        'Check-In (UTC)',
        'Check-Out (UTC)',
        'Working Hours',
        'Overtime Hours',
        'Punctuality',
        'Status',
      ];
      const rows = formatted.map((r) =>
        [
          sanitizeCsvField(r.employeeDetails?.name || 'N/A'),
          sanitizeCsvField(r.employeeDetails?.email || 'N/A'),
          sanitizeCsvField(r.employeeDetails?.department || 'N/A'),
          sanitizeCsvField(r.date),
          sanitizeCsvField(r.checkIn ? new Date(r.checkIn).toISOString().slice(11, 19) : 'N/A'),
          sanitizeCsvField(r.checkOut ? new Date(r.checkOut).toISOString().slice(11, 19) : 'In Progress'),
          sanitizeCsvField(String(r.workingHours)),
          sanitizeCsvField(String(r.overtimeHours)),
          sanitizeCsvField(r.isLate ? `Late (${r.lateMinutes}m)` : 'On Time'),
          sanitizeCsvField(r.status),
        ].join(',')
      );

      const csvContent = [headers.join(','), ...rows].join('\r\n');
      const filename = `chronicle_attendance_${startDate || 'all'}_${endDate || 'all'}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(csvContent);
      return;
    }

    res.json({ success: true, count: formatted.length, records: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to generate report' });
  }
});

export default router;
