import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { execute, queryOne } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { adminAuth } from '../../src/lib/firebase-admin.ts';
import { getOrCreateFirebaseUser } from '../../src/db/users.ts';

const router = Router();

// Rate limiter for login endpoint to prevent brute force / credential stuffing attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 10, // Limit each IP to 10 login requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login gagal dari IP ini. Silakan coba kembali dalam 15 menit demi keamanan.'
  }
});

router.post('/login', loginLimiter, async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ success: false, message: 'Email dan password wajib diisi.' });
    return;
  }

  const user = await queryOne<{
    id: number;
    email: string;
    password_hash: string;
    name: string;
    role: 'Admin' | 'Coordinator' | 'Teknisi' | 'Vendor';
    is_active: number;
  }>('SELECT id, email, password_hash, name, role, is_active FROM users WHERE LOWER(email) = LOWER(?);', [email.trim()]);

  if (!user) {
    res.status(401).json({ success: false, message: 'Email atau password salah.' });
    return;
  }

  if (user.is_active !== 1) {
    res.status(403).json({ success: false, message: 'Akun Anda sedang dinonaktifkan. Hubungi Administrator.' });
    return;
  }

  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) {
    res.status(401).json({ success: false, message: 'Email atau password salah.' });
    return;
  }

  // Generate signed cryptographic JWT token
  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name
  });

  // Set secure cookie
  res.cookie('user_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  const now = new Date().toISOString();
  await execute(`
    INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, 'LOGIN', 'AUTH', ?, 'User berhasil login ke sistem', ?, ?);
  `, [user.id, user.name, user.role, user.id.toString(), req.ip || '127.0.0.1', now]);

  res.json({
    success: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    },
    token
  });
});

router.post('/firebase', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Token autentikasi Firebase tidak ditemukan.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ success: false, message: 'Token autentikasi Firebase kosong.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.uid || !decoded.email) {
      res.status(401).json({ success: false, message: 'Akun Google tidak memiliki alamat email yang valid.' });
      return;
    }

    const user = await getOrCreateFirebaseUser(decoded.uid, decoded.email, decoded.name);
    if (user.is_active !== 1) {
      res.status(403).json({ success: false, message: 'Akun Anda sedang dinonaktifkan. Hubungi Administrator.' });
      return;
    }

    const now = new Date().toISOString();
    await execute(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, 'LOGIN', 'AUTH', ?, 'User berhasil login melalui Google (Firebase Auth)', ?, ?);`,
      [user.id, user.name, user.role, user.id.toString(), req.ip || '127.0.0.1', now]
    );

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err: any) {
    console.error('Firebase auth verification failed:', err);
    const status = err?.code?.startsWith?.('auth/') ? 401 : 500;
    const message =
      status === 401
        ? 'Token Google / Firebase tidak valid atau sudah kedaluwarsa.'
        : 'Gagal memverifikasi akun. Silakan coba lagi.';
    res.status(status).json({ success: false, message });
  }
});

router.post('/logout', requireAuth, async (req: Request, res: Response) => {
  if (req.user) {
    const isAutoLogout = req.query.reason === 'inactivity';
    const detailMsg = isAutoLogout
      ? 'Auto logout karena tidak ada aktivitas (Inactivity 15 menit - Role Teknisi)'
      : 'User logout dari sistem';
    const now = new Date().toISOString();
    await execute(`
      INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, ?, ?, 'LOGOUT', 'AUTH', ?, ?, ?, ?);
    `, [req.user.id, req.user.name, req.user.role, req.user.id.toString(), detailMsg, req.ip || '127.0.0.1', now]);
  }

  res.clearCookie('user_session', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  });
  res.json({ success: true, message: 'Berhasil logout.' });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  const responseBody: {
    success: boolean;
    user: typeof req.user;
    token?: string;
  } = {
    success: true,
    user: req.user,
  };

  if (req.user!.authProvider !== 'firebase') {
    responseBody.token = signToken({
      id: req.user!.id,
      email: req.user!.email,
      role: req.user!.role,
      name: req.user!.name
    });
  }

  res.json(responseBody);
});

export default router;
