import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Leave, User } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';
import { isValidDateFormat } from '../utils/date.ts';

const router = Router();

function calculateDaysBetween(startStr: string, endStr: string): number {
  const s = new Date(`${startStr}T12:00:00Z`);
  const e = new Date(`${endStr}T12:00:00Z`);
  const diff = Math.abs(e.getTime() - s.getTime());
  return Math.max(1, Math.round(diff / (1000 * 3600 * 24)) + 1);
}

function formatLeaveDoc(doc: any) {
  const emp = doc.employee && typeof doc.employee === 'object' ? doc.employee : null;
  const rev = doc.reviewedBy && typeof doc.reviewedBy === 'object' ? doc.reviewedBy : null;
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
    startDate: doc.startDate,
    endDate: doc.endDate,
    leaveType: doc.leaveType,
    reason: doc.reason,
    daysCount: doc.daysCount,
    status: doc.status,
    reviewedBy: rev ? String(rev._id) : doc.reviewedBy ? String(doc.reviewedBy) : null,
    reviewerName: rev ? rev.name : undefined,
    reviewedAt: doc.reviewedAt ? new Date(doc.reviewedAt).toISOString() : null,
    reviewerComment: doc.reviewerComment || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// GET /api/leaves/balances
router.get('/balances', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userDoc = await User.findById(req.user!._id).select('leaveQuotas').lean();
    const quotas = userDoc?.leaveQuotas || { annual: 18, sick: 10, personal: 5 };

    const usedAgg = await Leave.aggregate([
      {
        $match: {
          employee: new mongoose.Types.ObjectId(req.user!._id),
          status: 'approved',
        },
      },
      {
        $group: {
          _id: '$leaveType',
          used: { $sum: '$daysCount' },
        },
      },
    ]);

    const usedMap: Record<string, number> = { annual: 0, sick: 0, personal: 0, unpaid: 0 };
    for (const row of usedAgg) usedMap[row._id] = row.used;

    res.json({
      success: true,
      balances: {
        annual: { total: quotas.annual, used: usedMap.annual, remaining: Math.max(0, quotas.annual - usedMap.annual) },
        sick: { total: quotas.sick, used: usedMap.sick, remaining: Math.max(0, quotas.sick - usedMap.sick) },
        personal: {
          total: quotas.personal,
          used: usedMap.personal,
          remaining: Math.max(0, quotas.personal - usedMap.personal),
        },
        unpaid: { used: usedMap.unpaid },
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch leave balances' });
  }
});

// POST /api/leaves
router.post('/', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, leaveType, reason } = req.body;

    if (!startDate || !isValidDateFormat(startDate)) {
      res.status(400).json({ success: false, message: 'Valid startDate is required (YYYY-MM-DD)' });
      return;
    }
    if (!endDate || !isValidDateFormat(endDate)) {
      res.status(400).json({ success: false, message: 'Valid endDate is required (YYYY-MM-DD)' });
      return;
    }
    if (startDate > endDate) {
      res.status(400).json({ success: false, message: 'startDate cannot be after endDate' });
      return;
    }
    const validTypes = ['annual', 'sick', 'personal', 'unpaid'];
    if (!leaveType || !validTypes.includes(leaveType)) {
      res.status(400).json({ success: false, message: `leaveType must be one of: ${validTypes.join(', ')}` });
      return;
    }
    if (!reason || !String(reason).trim()) {
      res.status(400).json({ success: false, message: 'Reason for leave is required' });
      return;
    }

    const daysCount = calculateDaysBetween(startDate, endDate);
    const created = await Leave.create({
      employee: req.user!._id,
      startDate,
      endDate,
      leaveType,
      reason: String(reason).trim(),
      daysCount,
      status: 'pending',
    });

    const populated = await created.populate('employee', 'name email department avatarUrl');
    res.status(201).json({
      success: true,
      message: `Leave request submitted (${daysCount} day${daysCount === 1 ? '' : 's'})`,
      leave: formatLeaveDoc(populated.toObject()),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to submit leave request' });
  }
});

// GET /api/leaves/my-leaves
router.get('/my-leaves', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const docs = await Leave.find({ employee: req.user!._id })
      .populate('employee', 'name email department avatarUrl')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: docs.length, leaves: docs.map(formatLeaveDoc) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch personal leaves' });
  }
});

// GET /api/leaves (Admin)
router.get('/', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { status, employeeId } = req.query;
    const filter: Record<string, any> = {};

    if (status && typeof status === 'string' && ['pending', 'approved', 'rejected'].includes(status)) {
      filter.status = status;
    }
    if (employeeId && typeof employeeId === 'string' && employeeId !== 'all') {
      if (mongoose.isValidObjectId(employeeId)) filter.employee = employeeId;
    }

    const docs = await Leave.find(filter)
      .populate('employee', 'name email department avatarUrl')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: docs.length, leaves: docs.map(formatLeaveDoc) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch leave requests' });
  }
});

// PATCH /api/leaves/:id/status (Admin)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { status, reviewerComment = '' } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid leave request ID' });
      return;
    }
    if (!['approved', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be "approved" or "rejected"' });
      return;
    }

    const updated = await Leave.findByIdAndUpdate(
      id,
      {
        status,
        reviewedBy: req.user!._id,
        reviewedAt: new Date(),
        reviewerComment: String(reviewerComment).trim(),
      },
      { new: true }
    )
      .populate('employee', 'name email department avatarUrl')
      .populate('reviewedBy', 'name')
      .lean();

    if (!updated) {
      res.status(404).json({ success: false, message: 'Leave request not found' });
      return;
    }

    res.json({
      success: true,
      message: `Leave request has been ${status}`,
      leave: formatLeaveDoc(updated),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update leave request' });
  }
});

export default router;
