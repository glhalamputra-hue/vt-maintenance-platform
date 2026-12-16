import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { adminAuth } from '../../src/lib/firebase-admin.ts';
import { getOrCreateFirebaseUser, getUserById } from '../../src/db/users.ts';

const EPHEMERAL_DEV_JWT_SECRET = crypto.randomBytes(32).toString('hex');
export const JWT_SECRET = process.env.JWT_SECRET || EPHEMERAL_DEV_JWT_SECRET;

export interface AuthUser {
  id: number;
  uid?: string | null;
  email: string;
  name: string;
  role: 'Admin' | 'Coordinator' | 'Teknisi' | 'Vendor';
  is_active: number;
  authProvider?: 'firebase' | 'local';
}

export function isAdminOrCoordinator(role?: string | null): boolean {
  const normalized = role?.toLowerCase();
  return normalized === 'admin' || normalized === 'coordinator';
}

export interface JwtPayload {
  id: number;
  email: string;
  role: string;
  name?: string;
}

/**
 * Sign a cryptographic JWT token for authenticated users (expires in 7 days)
 */
export function signToken(user: { id: number; email: string; role: string; name?: string }): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Verify a cryptographic JWT token
 */
export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  let rawToken: string | null = null;

  // 1. Check Authorization Header: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.substring(7).trim();
  }
  // 2. Check Session Cookie
  else if (req.cookies && req.cookies.user_session) {
    rawToken = req.cookies.user_session;
  }
  // 3. Check Query Token (e.g. for authorized downloads)
  else if (req.query && (req.query.token || req.query.auth_token)) {
    rawToken = ((req.query.token || req.query.auth_token) as string).trim();
  }

  if (!rawToken) {
    next();
    return;
  }

  // First try local Engineering JWT token (synchronous HMAC verification)
  const localDecoded = verifyToken(rawToken);
  if (localDecoded && localDecoded.id) {
    try {
      const user = await getUserById(localDecoded.id);
      if (user && user.is_active === 1) {
        req.user = { ...user, authProvider: 'local' };
      }
    } catch (err) {
      console.error('Error fetching local auth user:', err);
    }
    next();
    return;
  }

  // Otherwise verify cryptographically as a Firebase ID token via firebase-admin
  try {
    const firebaseDecoded = await adminAuth.verifyIdToken(rawToken);
    if (firebaseDecoded?.uid && firebaseDecoded?.email) {
      const syncedUser = await getOrCreateFirebaseUser(
        firebaseDecoded.uid,
        firebaseDecoded.email,
        firebaseDecoded.name
      );
      if (syncedUser && syncedUser.is_active === 1) {
        req.user = { ...syncedUser, authProvider: 'firebase' };
      }
    }
  } catch {
    // Invalid or expired token; protected routes will return 401 via requireAuth
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan. Silakan login kembali.' });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan. Silakan login kembali.' });
    return;
  }
  if (req.user.role?.toLowerCase() !== 'admin') {
    res.status(403).json({ success: false, message: 'Akses ditolak. Fitur ini hanya dapat diakses oleh Admin.' });
    return;
  }
  next();
}

export function requireAdminOrCoordinator(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan. Silakan login kembali.' });
    return;
  }
  if (!isAdminOrCoordinator(req.user.role)) {
    res.status(403).json({ success: false, message: 'Akses ditolak. Fitur ini hanya dapat diakses oleh Admin atau Coordinator.' });
    return;
  }
  next();
}

export function requireCoordinator(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan. Silakan login kembali.' });
    return;
  }
  if (req.user.role?.toLowerCase() !== 'coordinator') {
    res.status(403).json({ success: false, message: 'Akses ditolak. Pemilahan kategori laporan hanya dapat dilakukan oleh Coordinator.' });
    return;
  }
  next();
}
