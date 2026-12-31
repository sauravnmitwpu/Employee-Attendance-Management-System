import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { AiInsight, AiChatSession } from '../models/index.ts';
import { AuthenticatedRequest, authenticateToken, requireAdmin } from '../middleware/auth.ts';
import {
  GEMINI_MODEL,
  getGeminiClient,
  formatGeminiError,
  getWorkforceSnapshot,
} from '../services/gemini.ts';

const router = Router();

// GET /api/ai/insights/latest (Admin)
router.get('/insights/latest', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const latest = await AiInsight.findOne().sort({ createdAt: -1 }).lean();
    res.json({
      success: true,
      insight: latest ? { ...latest, _id: String(latest._id) } : null,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load AI insights' });
  }
});

// POST /api/ai/insights/generate (Admin)
router.post('/insights/generate', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const snapshot = await getWorkforceSnapshot();
    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a senior workforce operations analyst preparing a concise editorial attendance briefing from verified MongoDB metrics. Cite real employee names, departments, and numbers strictly from the provided snapshot. Never invent metrics.',
      input: `Analyze this 14-day workforce attendance snapshot and identify key patterns, anomalies (late clusters, sustained overtime, missed check-outs, pending leaves), and practical actions:\n${JSON.stringify(snapshot)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'Short 6-10 word editorial headline summarizing attendance health.' },
            summary: { type: 'string', description: 'Two concise sentences summarizing overall workforce pulse.' },
            findings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  detail: { type: 'string' },
                  severity: { type: 'string', enum: ['info', 'warning', 'critical'] },
                  department: { type: 'string' },
                },
                required: ['title', 'detail', 'severity', 'department'],
              },
            },
            recommendedActions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['headline', 'summary', 'findings', 'recommendedActions'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const saved = await AiInsight.create({
      dateKey: snapshot.today,
      headline: parsed.headline || 'Attendance Operations Briefing',
      summary: parsed.summary || 'Summary generated from live attendance records.',
      findings: Array.isArray(parsed.findings) ? parsed.findings.slice(0, 5) : [],
      recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.slice(0, 4) : [],
      metricsSnapshot: {
        attendanceRate: snapshot.attendanceRateToday,
        lateArrivalsCount: snapshot.last14Days.lateArrivalsCount,
        overtimeHoursTotal: snapshot.last14Days.totalOvertimeHours,
        pendingLeavesCount: snapshot.pendingLeavesCount,
      },
      generatedBy: req.user!._id,
    });

    res.status(201).json({
      success: true,
      insight: { ...saved.toObject(), _id: String(saved._id) },
    });
  } catch (error: any) {
    const mapped = formatGeminiError(error);
    res.status(mapped.status).json({ success: false, message: mapped.message });
  }
});

// POST /api/ai/leave-draft (Authenticated: employee leave justification OR admin review comment)
router.post('/leave-draft', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { mode = 'employee_request', leaveType = 'annual', startDate = '', endDate = '', notes = '', decision = 'approved', employeeName = '' } = req.body;
    if (!notes || !String(notes).trim()) {
      res.status(400).json({ success: false, message: 'Please provide brief notes so AI can draft your message.' });
      return;
    }

    const ai = getGeminiClient();
    const isAdminReview = mode === 'admin_review';

    if (isAdminReview && req.user!.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Forbidden: Only administrators can draft review comments.' });
      return;
    }

    const prompt = isAdminReview
      ? `Draft a respectful, concise (1-2 sentences) administrator leave review comment for ${employeeName || 'the employee'}. Decision: ${decision}. Leave type: ${leaveType}, dates: ${startDate} to ${endDate}. Manager notes: ${notes}`
      : `Polish this employee leave request reason into a clear, professional, policy-friendly note (2-3 sentences max, no salutation/signature needed) suitable for HR review. Leave type: ${leaveType}, dates: ${startDate || 'upcoming'} to ${endDate || 'upcoming'}. Rough notes: ${notes}`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are an HR communications assistant. Produce crisp, natural, plain-text workplace messages without markdown symbols, bullet lists, or placeholder brackets.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            draft: { type: 'string' },
            policyNote: { type: 'string', description: 'One short tip on policy compliance or handoff.' },
          },
          required: ['draft', 'policyNote'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      success: true,
      draft: parsed.draft || '',
      policyNote: parsed.policyNote || '',
    });
  } catch (error: any) {
    const mapped = formatGeminiError(error);
    res.status(mapped.status).json({ success: false, message: mapped.message });
  }
});

// POST /api/ai/policy-draft (Admin: draft announcement or policy notice from short notes)
router.post('/policy-draft', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { notes = '', audience = 'all staff' } = req.body;
    if (!notes || !String(notes).trim()) {
      res.status(400).json({ success: false, message: 'Provide brief bullet notes to draft a notice.' });
      return;
    }

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You draft concise, authoritative, warm institutional policy notices and announcements for an internal workforce portal. No markdown formatting.',
      input: `Draft an official workplace announcement for ${audience} based on these rough notes:\n${notes}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            message: { type: 'string' },
            priority: { type: 'string', enum: ['normal', 'important', 'urgent'] },
          },
          required: ['title', 'message', 'priority'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      success: true,
      title: parsed.title || '',
      message: parsed.message || '',
      priority: ['normal', 'important', 'urgent'].includes(parsed.priority) ? parsed.priority : 'normal',
    });
  } catch (error: any) {
    const mapped = formatGeminiError(error);
    res.status(mapped.status).json({ success: false, message: mapped.message });
  }
});

// GET /api/ai/chat/sessions (Admin)
router.get('/chat/sessions', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const sessions = await AiChatSession.find({ owner: req.user!._id })
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();
    res.json({
      success: true,
      sessions: sessions.map((s) => ({ ...s, _id: String(s._id) })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load chat sessions' });
  }
});

// POST /api/ai/chat/sessions (Admin)
router.post('/chat/sessions', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { title = 'New Workforce Inquiry' } = req.body;
    const session = await AiChatSession.create({
      owner: req.user!._id,
      title: String(title).trim().slice(0, 120) || 'New Workforce Inquiry',
      messages: [],
    });
    res.status(201).json({
      success: true,
      session: { ...session.toObject(), _id: String(session._id) },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to create chat session' });
  }
});

// DELETE /api/ai/chat/sessions/:id (Admin)
router.delete('/chat/sessions/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid session ID' });
      return;
    }
    await AiChatSession.findOneAndDelete({ _id: id, owner: req.user!._id });
    res.json({ success: true, message: 'Session deleted' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to delete session' });
  }
});

// POST /api/ai/chat (Admin multi-turn Q&A grounded in live Mongoose workforce snapshot)
router.post('/chat', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { sessionId, message } = req.body;
    if (!message || !String(message).trim()) {
      res.status(400).json({ success: false, message: 'Message cannot be empty' });
      return;
    }

    const userText = String(message).trim();
    let session = sessionId && mongoose.isValidObjectId(sessionId)
      ? await AiChatSession.findOne({ _id: sessionId, owner: req.user!._id })
      : null;

    if (!session) {
      session = await AiChatSession.create({
        owner: req.user!._id,
        title: userText.slice(0, 56),
        messages: [],
      });
    } else if (session.messages.length === 0) {
      session.title = userText.slice(0, 56);
    }

    const snapshot = await getWorkforceSnapshot();
    const ai = getGeminiClient();

    const priorHistory = session.messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const conversationTranscript = priorHistory
      .map((m) => `${m.role === 'user' ? 'Admin' : 'Analyst'}: ${m.text}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are the Chronicle Workforce Copilot helping an HR administrator interpret live MongoDB attendance, overtime, punctuality, and leave data. Always answer concisely in plain, well-structured prose with exact names and numbers from the LIVE SNAPSHOT. Never fabricate records or expose database internals/secrets.',
      input: `LIVE WORKFORCE SNAPSHOT (as of ${snapshot.generatedAt}):\n${JSON.stringify(snapshot)}\n\n${
        conversationTranscript ? `CONVERSATION SO FAR:\n${conversationTranscript}\n\n` : ''
      }Admin Question: ${userText}`,
      store: false,
    });

    const assistantText =
      interaction.output_text?.trim() || 'I could not generate a response from the current workforce data.';
    const snapshotLabel = `${snapshot.checkedInToday}/${snapshot.totalActiveEmployees} present · ${snapshot.pendingLeavesCount} pending leaves`;

    session.messages.push(
      { role: 'user', text: userText, timestamp: new Date() },
      { role: 'assistant', text: assistantText, timestamp: new Date(), snapshotLabel }
    );
    await session.save();

    res.json({
      success: true,
      session: { ...session.toObject(), _id: String(session._id) },
      reply: assistantText,
      snapshotLabel,
    });
  } catch (error: any) {
    const mapped = formatGeminiError(error);
    res.status(mapped.status).json({ success: false, message: mapped.message });
  }
});

// POST /api/ai/executive-report (Admin: executive monthly report summary for selected date window)
router.post('/executive-report', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, department = 'all' } = req.body;
    const snapshot = await getWorkforceSnapshot(
      startDate || undefined,
      endDate || undefined,
      department || 'all'
    );
    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You write crisp executive workforce attendance reports suitable for university evaluators and senior leadership. Ground every statement strictly in the verified MongoDB metrics provided.',
      input: `Generate an executive attendance briefing for period ${startDate || 'last 14 days'} to ${endDate || snapshot.today}, department scope: ${department}.\nData:\n${JSON.stringify(snapshot)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            executiveSummary: { type: 'string' },
            highlights: { type: 'array', items: { type: 'string' } },
            risks: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'executiveSummary', 'highlights', 'risks', 'recommendations'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      success: true,
      report: {
        ...parsed,
        period: `${startDate || 'Last 14 days'} to ${endDate || snapshot.today}`,
        department,
        generatedAt: new Date().toISOString(),
        metrics: {
          totalRecords: snapshot.last14Days.totalRecords,
          avgShiftHours: snapshot.last14Days.averageShiftHours,
          lateArrivals: snapshot.last14Days.lateArrivalsCount,
          totalOvertime: snapshot.last14Days.totalOvertimeHours,
        },
      },
    });
  } catch (error: any) {
    const mapped = formatGeminiError(error);
    res.status(mapped.status).json({ success: false, message: mapped.message });
  }
});

export default router;
