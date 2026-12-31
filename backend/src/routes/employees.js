import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = Router();

// GET /api/employees (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role, active, department, search } = req.query;
    const query = {};

    if (role) query.role = role;
    if (active !== undefined) query.active = active === 'true';
    if (department && department !== 'all') query.department = new RegExp(`^${department}$`, 'i');
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } }
      ];
    }

    const employees = await User.find(query).select('-passwordHash').sort({ createdAt: -1 });

    res.json({
      success: true,
      count: employees.length,
      employees
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch employees' });
  }
});

// POST /api/employees (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, email, password, department, role = 'employee', active = true } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Valid email is required' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    if (!department || !department.trim()) {
      return res.status(400).json({ success: false, message: 'Department is required' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An employee with this email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const employee = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      department: department.trim(),
      role,
      active: Boolean(active)
    });

    const userObj = employee.toJSON();

    res.status(201).json({
      success: true,
      message: 'Employee created successfully',
      employee: userObj
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to create employee' });
  }
});

// GET /api/employees/:id
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.role !== 'admin' && req.user._id.toString() !== id) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const employee = await User.findById(id).select('-passwordHash');
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    res.json({ success: true, employee });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch employee' });
  }
});

// PUT /api/employees/:id (Admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, department, role, active, password } = req.body;

    const employee = await User.findById(id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    if (email && email.toLowerCase().trim() !== employee.email) {
      const duplicate = await User.findOne({ email: email.toLowerCase().trim(), _id: { $ne: id } });
      if (duplicate) {
        return res.status(409).json({ success: false, message: 'An employee with this email already exists' });
      }
      employee.email = email.toLowerCase().trim();
    }

    if (name) employee.name = name.trim();
    if (department) employee.department = department.trim();
    if (role && ['admin', 'employee'].includes(role)) employee.role = role;
    if (active !== undefined) employee.active = Boolean(active);

    if (password && password.length >= 6) {
      const salt = await bcrypt.genSalt(10);
      employee.passwordHash = await bcrypt.hash(password, salt);
    }

    await employee.save();

    res.json({
      success: true,
      message: 'Employee updated successfully',
      employee: employee.toJSON()
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update employee' });
  }
});

// PATCH /api/employees/:id/status (Admin only: activate/deactivate)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { active } = req.body;

    if (typeof active !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Field "active" must be a boolean' });
    }

    if (req.user._id.toString() === id && !active) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own administrative account' });
    }

    const employee = await User.findByIdAndUpdate(id, { active }, { new: true }).select('-passwordHash');
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    res.json({
      success: true,
      message: `Employee account ${active ? 'activated' : 'deactivated'} successfully`,
      employee
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update status' });
  }
});

export default router;
