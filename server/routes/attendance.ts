import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Attendance, User } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';
import { getBusinessToday, isValidDateFormat } from '../utils/date.ts';

const router = Router();

function formatAttendanceRecord(doc: any) {
  const emp = doc.employee && typeof doc.employee === 'object' ? doc.employee : null;
  return {
    _id: String(doc._id),
    employee: emp ? String(emp._id) : String(doc.employee),
    employeeDetails: emp
      ? {
          _id: String(emp._id),
          name: emp.name,
          email: emp.email,
          department: emp.department,
          avatarUrl: emp.avatarUrl || '',
        }
      : undefined,
    date: doc.date,
    checkIn: doc.checkIn instanceof Date ? doc.checkIn.toISOString() : doc.checkIn,
    checkOut: doc.checkOut ? (doc.checkOut instanceof Date ? doc.checkOut.toISOString() : doc.checkOut) : null,
    workingHours: doc.workingHours ?? 0,
    overtimeHours: doc.overtimeHours ?? 0,
    isLate: Boolean(doc.isLate),
    lateMinutes: doc.lateMinutes ?? 0,
    status: doc.status,
    regularization: doc.regularization || undefined,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// POST /api/attendance/check-in
router.post('/check-in', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.user!._id;
    const businessDate = getBusinessToday();

    const now = new Date();
    // Standard shift start 09:00 UTC with 30-min grace until 09:30 UTC
    const graceCutoff = new Date(`${businessDate}T09:30:00.000Z`);
    const isLate = now.getTime() > graceCutoff.getTime();
    const lateMinutes = isLate ? Math.round((now.getTime() - graceCutoff.getTime()) / 60000) : 0;

    const record = await Attendance.create({
      employee: employeeId,
      date: businessDate,
      checkIn: now,
      checkOut: null,
      workingHours: 0,
      overtimeHours: 0,
      isLate,
      lateMinutes,
      status: 'present',
    });

    const populated = await record.populate('employee', 'name email department avatarUrl');
    res.status(201).json({
      success: true,
      message: isLate
        ? `Checked in for ${businessDate} (${lateMinutes} min past grace window)`
        : `Checked in successfully for ${businessDate}`,
      attendance: formatAttendanceRecord(populated.toObject()),
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'You have already checked in today. Duplicate check-ins are blocked by the database unique index.',
      });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Check-in failed' });
  }
});

// POST /api/attendance/check-out
router.post('/check-out', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.user!._id;
    const businessDate = getBusinessToday();

    const record = await Attendance.findOne({ employee: employeeId, date: businessDate });
    if (!record) {
      res.status(400).json({
        success: false,
        message: 'No active check-in found for today. Please check in before checking out.',
      });
      return;
    }
    if (record.checkOut) {
      res.status(409).json({
        success: false,
        message: 'You have already checked out for today.',
      });
      return;
    }

    const now = new Date();
    const hoursRaw = (now.getTime() - record.checkIn.getTime()) / (1000 * 3600);
    const workingHours = Number(Math.max(0.01, hoursRaw).toFixed(2));
    const overtimeHours = Number(Math.max(0, workingHours - 8).toFixed(2));

    record.checkOut = now;
    record.workingHours = workingHours;
    record.overtimeHours = overtimeHours;
    record.status = 'completed';
    await record.save();

    const populated = await record.populate('employee', 'name email department avatarUrl');
    res.json({
      success: true,
      message: `Checked out successfully. Total: ${workingHours} hrs${overtimeHours > 0 ? ` (Overtime: ${overtimeHours} hrs)` : ''}`,
      attendance: formatAttendanceRecord(populated.toObject()),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Check-out failed' });
  }
});

// POST /api/attendance/regularize (Employee submits missed punch correction request for admin review)
router.post('/regularize', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { date, checkInTime, checkOutTime, reason } = req.body;
    const employeeId = req.user!._id;

    if (!date || !isValidDateFormat(date)) {
      res.status(400).json({ success: false, message: 'Valid date (YYYY-MM-DD) is required' });
      return;
    }
    if (!checkInTime || !checkOutTime || !reason || !String(reason).trim()) {
      res.status(400).json({
        success: false,
        message: 'checkInTime, checkOutTime, and justification reason are required',
      });
      return;
    }

    const checkInDate = new Date(`${date}T${checkInTime}:00.000Z`);
    const checkOutDate = new Date(`${date}T${checkOutTime}:00.000Z`);
    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
      res.status(400).json({ success: false, message: 'Check-out time must be after check-in time' });
      return;
    }

    let record = await Attendance.findOne({ employee: employeeId, date });
    const hours = Number(((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 3600)).toFixed(2));
    const overtime = Number(Math.max(0, hours - 8).toFixed(2));

    if (!record) {
      record = new Attendance({
        employee: employeeId,
        date,
        checkIn: checkInDate,
        checkOut: req.user!.role === 'admin' ? checkOutDate : null,
        workingHours: req.user!.role === 'admin' ? hours : 0,
        overtimeHours: req.user!.role === 'admin' ? overtime : 0,
        status: req.user!.role === 'admin' ? 'completed' : 'present',
        regularization: {
          requested: true,
          reason: String(reason).trim(),
          requestedCheckIn: checkInDate,
          requestedCheckOut: checkOutDate,
          status: req.user!.role === 'admin' ? 'approved' : 'pending',
          requestedAt: new Date(),
        },
      });
    } else {
      record.regularization = {
        requested: true,
        reason: String(reason).trim(),
        requestedCheckIn: checkInDate,
        requestedCheckOut: checkOutDate,
        status: req.user!.role === 'admin' ? 'approved' : 'pending',
        requestedAt: new Date(),
      };
      if (req.user!.role === 'admin') {
        record.checkIn = checkInDate;
        record.checkOut = checkOutDate;
        record.workingHours = hours;
        record.overtimeHours = overtime;
        record.status = 'completed';
      }
    }

    await record.save();
    const populated = await record.populate('employee', 'name email department avatarUrl');

    res.json({
      success: true,
      message:
        req.user!.role === 'admin'
          ? 'Attendance record regularized immediately'
          : 'Regularization request submitted for administrator approval',
      attendance: formatAttendanceRecord(populated.toObject()),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Regularization failed' });
  }
});

// PATCH /api/attendance/:id/regularize (Admin approves or rejects a pending regularization)
router.patch('/:id/regularize', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { status, comment = '' } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid attendance record ID' });
      return;
    }
    if (!['approved', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be "approved" or "rejected"' });
      return;
    }

    const record = await Attendance.findById(id);
    if (!record || !record.regularization?.requested) {
      res.status(404).json({ success: false, message: 'Pending regularization request not found' });
      return;
    }

    record.regularization.status = status;
    record.regularization.reviewedComment = String(comment).trim();

    if (status === 'approved') {
      const cin = record.regularization.requestedCheckIn || record.checkIn;
      const cout = record.regularization.requestedCheckOut;
      if (cout && cout > cin) {
        record.checkIn = cin;
        record.checkOut = cout;
        const hrs = Number(((cout.getTime() - cin.getTime()) / (1000 * 3600)).toFixed(2));
        record.workingHours = hrs;
        record.overtimeHours = Number(Math.max(0, hrs - 8).toFixed(2));
        record.status = 'completed';
      }
    }

    await record.save();
    const populated = await record.populate('employee', 'name email department avatarUrl');
    res.json({
      success: true,
      message: `Regularization request ${status}`,
      attendance: formatAttendanceRecord(populated.toObject()),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update regularization' });
  }
});

// GET /api/attendance/status
router.get('/status', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const businessDate = getBusinessToday();
    const record = await Attendance.findOne({ employee: req.user!._id, date: businessDate })
      .populate('employee', 'name email department avatarUrl')
      .lean();

    let status = 'not_checked_in';
    if (record) status = record.checkOut ? 'completed' : 'checked_in';

    res.json({
      success: true,
      businessDate,
      status,
      record: record ? formatAttendanceRecord(record) : null,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch status' });
  }
});

// GET /api/attendance/history
router.get('/history', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { employeeId, date, startDate, endDate, regularization } = req.query;
    const filter: Record<string, any> = {};

    if (req.user!.role === 'admin') {
      if (employeeId && typeof employeeId === 'string' && employeeId !== 'all') {
        if (!mongoose.isValidObjectId(employeeId)) {
          res.status(400).json({ success: false, message: 'Invalid employeeId' });
          return;
        }
        filter.employee = employeeId;
      }
    } else {
      filter.employee = req.user!._id;
    }

    if (date && typeof date === 'string') {
      if (!isValidDateFormat(date)) {
        res.status(400).json({ success: false, message: 'Invalid date format (YYYY-MM-DD)' });
        return;
      }
      filter.date = date;
    } else if (startDate || endDate) {
      filter.date = {};
      if (startDate && typeof startDate === 'string') {
        if (!isValidDateFormat(startDate)) {
          res.status(400).json({ success: false, message: 'Invalid startDate format' });
          return;
        }
        filter.date.$gte = startDate;
      }
      if (endDate && typeof endDate === 'string') {
        if (!isValidDateFormat(endDate)) {
          res.status(400).json({ success: false, message: 'Invalid endDate format' });
          return;
        }
        filter.date.$lte = endDate;
      }
    }

    if (regularization === 'pending') {
      filter['regularization.status'] = 'pending';
    }

    const docs = await Attendance.find(filter)
      .populate('employee', 'name email department avatarUrl')
      .sort({ date: -1, checkIn: -1 })
      .limit(200)
      .lean();

    res.json({
      success: true,
      count: docs.length,
      history: docs.map(formatAttendanceRecord),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch attendance history' });
  }
});

// GET /api/attendance/today (Admin only)
router.get('/today', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const today = getBusinessToday();
    const [records, activeCount] = await Promise.all([
      Attendance.find({ date: today }).populate('employee', 'name email department avatarUrl').lean(),
      User.countDocuments({ active: true, role: 'employee' }),
    ]);

    const checkedInTotal = records.length;
    const completedCheckout = records.filter((r) => r.checkOut !== null).length;
    const currentlyCheckedIn = records.filter((r) => r.checkOut === null).length;
    const lateArrivals = records.filter((r) => r.isLate).length;

    res.json({
      success: true,
      date: today,
      stats: {
        totalActiveEmployees: activeCount,
        checkedInTotal,
        currentlyCheckedIn,
        completedCheckout,
        lateArrivals,
        notReportedYet: Math.max(0, activeCount - checkedInTotal),
      },
      records: records.map(formatAttendanceRecord),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch today attendance' });
  }
});

export default router;
