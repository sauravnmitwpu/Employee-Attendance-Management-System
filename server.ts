import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './server/mongoose.ts';
import authRoutes from './server/routes/auth.ts';
import employeeRoutes from './server/routes/employees.ts';
import attendanceRoutes from './server/routes/attendance.ts';
import leaveRoutes from './server/routes/leaves.ts';
import reportRoutes from './server/routes/reports.ts';
import announcementRoutes from './server/routes/announcements.ts';
import aiRoutes from './server/routes/ai.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  // Connect Mongoose (external MONGODB_URI or zero-config in-memory MongoDB server)
  await connectDatabase();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/employees', employeeRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/leaves', leaveRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/ai', aiRoutes);

  // Health & Infrastructure probe (used by Docker HEALTHCHECK, Cloud Run, Render)
  app.get('/api/health', (_req: Request, res: Response) => {
    const db = getDatabaseStatus();
    res.status(db.connected ? 200 : 503).json({
      status: db.connected ? 'operational' : 'degraded',
      service: 'Chronicle Attendance MERN + AI API',
      database: db,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  // Centralized API Error Handler
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API Error:', err);
    res.status(err.status || 500).json({
      success: false,
      message: err.message || 'An internal server error occurred',
    });
  });

  // Frontend Serving
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const db = getDatabaseStatus();
    console.log(
      `[Chronicle Server] Listening on port ${PORT} · Engine: ${db.engine} (${db.mode}) · Mongoose v${db.mongooseVersion}`
    );
  });

  const shutdown = async () => {
    console.log('[Chronicle Server] Gracefully shutting down...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
