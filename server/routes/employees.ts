import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';

const router = Router();

// GET /api/employees (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { role, active, department, search } = req.query;
    const filter: Record<string, any> = {};

    if (role && typeof role === 'string' && ['admin', 'employee'].includes(role)) {
      filter.role = role;
    }
    if (active === 'true' || active === 'false') {
      filter.active = active === 'true';
    }
    if (department && typeof department === 'string' && department !== 'all') {
      filter.department = department;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { email: regex }, { department: regex }, { jobTitle: regex }];
    }

    const employees = await User.find(filter).select('-passwordHash').sort({ role: 1, name: 1 }).lean();

    res.json({
      success: true,
      count: employees.length,
      employees: employees.map((e) => ({ ...e, _id: String(e._id) })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch employees' });
  }
});

// POST /api/employees (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, email, password, department, jobTitle = '', role = 'employee', active = true, phone = '' } = req.body;

    if (!name || !String(name).trim()) {
      res.status(400).json({ success: false, message: 'Employee name is required' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      res.status(400).json({ success: false, message: 'A valid email address is required' });
      return;
    }
    if (!password || String(password).length < 6) {
      res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
      return;
    }
    if (!department || !String(department).trim()) {
      res.status(400).json({ success: false, message: 'Department is required' });
      return;
    }
    if (!['admin', 'employee'].includes(role)) {
      res.status(400).json({ success: false, message: 'Invalid role specified' });
      return;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
      department: String(department).trim(),
      jobTitle: String(jobTitle).trim(),
      phone: String(phone).trim(),
      role,
      active: Boolean(active),
    });

    res.status(201).json({
      success: true,
      message: 'Employee account created successfully',
      employee: created.toJSON(),
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({ success: false, message: 'An employee account with this email already exists' });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Failed to create employee' });
  }
});

// GET /api/employees/:id
router.get('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid employee ID' });
      return;
    }
    if (req.user?.role !== 'admin' && req.user?._id !== id) {
      res.status(403).json({ success: false, message: 'Forbidden: Cannot access other employee profiles' });
      return;
    }

    const employee = await User.findById(id).select('-passwordHash').lean();
    if (!employee) {
      res.status(404).json({ success: false, message: 'Employee not found' });
      return;
    }

    res.json({ success: true, employee: { ...employee, _id: String(employee._id) } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch employee' });
  }
});

// PUT /api/employees/:id (Admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid employee ID' });
      return;
    }

    const { name, email, department, jobTitle, phone, role, active, password } = req.body;
    const updates: Record<string, any> = {};

    if (name !== undefined && String(name).trim()) updates.name = String(name).trim();
    if (email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
        res.status(400).json({ success: false, message: 'Invalid email address' });
        return;
      }
      updates.email = String(email).trim().toLowerCase();
    }
    if (department !== undefined && String(department).trim()) updates.department = String(department).trim();
    if (jobTitle !== undefined) updates.jobTitle = String(jobTitle).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();
    if (role !== undefined) {
      if (!['admin', 'employee'].includes(role)) {
        res.status(400).json({ success: false, message: 'Invalid role' });
        return;
      }
      updates.role = role;
    }
    if (active !== undefined) updates.active = Boolean(active);
    if (password && String(password).trim().length >= 6) {
      updates.passwordHash = await bcrypt.hash(String(password).trim(), 10);
    }

    const updated = await User.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).select('-passwordHash');

    if (!updated) {
      res.status(404).json({ success: false, message: 'Employee not found' });
      return;
    }

    res.json({
      success: true,
      message: 'Employee updated successfully',
      employee: updated.toJSON(),
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({ success: false, message: 'Another employee already uses this email address' });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Failed to update employee' });
  }
});

// PATCH /api/employees/:id/status (Admin only)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { active } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid employee ID' });
      return;
    }
    if (typeof active !== 'boolean') {
      res.status(400).json({ success: false, message: 'Boolean field "active" is required' });
      return;
    }
    if (req.user?._id === id && !active) {
      res.status(400).json({ success: false, message: 'You cannot deactivate your own administrative account' });
      return;
    }

    const updated = await User.findByIdAndUpdate(id, { active }, { new: true }).select('-passwordHash');
    if (!updated) {
      res.status(404).json({ success: false, message: 'Employee not found' });
      return;
    }

    res.json({
      success: true,
      message: `Employee account ${active ? 'activated' : 'deactivated'} successfully`,
      employee: updated.toJSON(),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update status' });
  }
});

export default router;
