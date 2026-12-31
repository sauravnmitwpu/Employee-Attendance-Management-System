import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Announcement } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';

const router = Router();

// GET /api/announcements
router.get('/', authenticateToken, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const docs = await Announcement.find().sort({ createdAt: -1 }).limit(20).lean();
    res.json({
      success: true,
      count: docs.length,
      announcements: docs.map((a) => ({
        _id: String(a._id),
        title: a.title,
        message: a.message,
        priority: a.priority,
        author: a.authorName,
        createdAt: new Date(a.createdAt).toISOString(),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch announcements' });
  }
});

// POST /api/announcements (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { title, message, priority = 'normal' } = req.body;
    if (!title || !String(title).trim() || !message || !String(message).trim()) {
      res.status(400).json({ success: false, message: 'Title and message are required' });
      return;
    }
    const validPriority = ['normal', 'important', 'urgent'].includes(priority) ? priority : 'normal';

    const doc = await Announcement.create({
      title: String(title).trim(),
      message: String(message).trim(),
      priority: validPriority,
      author: req.user!._id,
      authorName: req.user!.name,
    });

    res.status(201).json({
      success: true,
      message: 'Announcement posted successfully',
      announcement: {
        _id: String(doc._id),
        title: doc.title,
        message: doc.message,
        priority: doc.priority,
        author: doc.authorName,
        createdAt: doc.createdAt.toISOString(),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to post announcement' });
  }
});

// DELETE /api/announcements/:id (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid announcement ID' });
      return;
    }
    await Announcement.findByIdAndDelete(id);
    res.json({ success: true, message: 'Announcement deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to delete announcement' });
  }
});

export default router;
