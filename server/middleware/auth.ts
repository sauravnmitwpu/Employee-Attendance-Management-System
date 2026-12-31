import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.ts';

export const JWT_SECRET =
  process.env.JWT_SECRET || 'chronicle-dev-jwt-secret-change-in-production-32chars';

export interface SafeUser {
  _id: string;
  name: string;
  email: string;
  department: string;
  jobTitle?: string;
  role: 'admin' | 'employee';
  active: boolean;
  phone?: string;
  avatarUrl?: string;
  leaveQuotas: {
    annual: number;
    sick: number;
    personal: number;
  };
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    res.status(401).json({ success: false, message: 'Access denied: Authentication token required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: string };
    const userDoc = await User.findById(decoded.id).select('-passwordHash').lean();

    if (!userDoc) {
      res.status(401).json({ success: false, message: 'User account no longer exists' });
      return;
    }

    if (!userDoc.active) {
      res.status(403).json({
        success: false,
        message: 'This employee account has been deactivated. Please contact your administrator.',
      });
      return;
    }

    req.user = {
      ...userDoc,
      _id: String(userDoc._id),
    } as SafeUser;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired authentication token' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ success: false, message: 'Forbidden: Administrator privileges required' });
    return;
  }
  next();
}

const loginAttempts = new Map<string, { count: number; firstAttempt: number }>();

export function loginRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 20;

  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAttempt > windowMs) {
    loginAttempts.set(ip, { count: 1, firstAttempt: now });
    next();
    return;
  }

  if (entry.count >= maxAttempts) {
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please wait 15 minutes before trying again.',
    });
    return;
  }

  entry.count += 1;
  next();
}
