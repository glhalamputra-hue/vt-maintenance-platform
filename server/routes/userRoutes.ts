import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { execute, queryAll, queryOne, transaction } from '../db.js';
import { requireAdminOrCoordinator } from '../middleware/auth.js';

const router = Router();

// GET all users
router.get('/', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const users = await queryAll(`
    SELECT id, email, name, role, is_active, created_at, updated_at
    FROM users
    ORDER BY role ASC, name ASC;
  `);
  res.json({ success: true, data: users });
});

// POST create user
router.post('/', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { email, password, name, role } = req.body;

  if (!email || !password || !name || !role) {
    res.status(400).json({ success: false, message: 'Semua field wajib diisi (email, password, nama, role).' });
    return;
  }

  if (password.trim().length < 6) {
    res.status(400).json({ success: false, message: 'Password minimal harus 6 karakter.' });
    return;
  }

  if (!['Admin', 'Coordinator', 'Teknisi', 'Vendor'].includes(role)) {
    res.status(400).json({ success: false, message: 'Role harus Admin, Coordinator, Teknisi, atau Vendor.' });
    return;
  }

  const existing = await queryOne('SELECT id FROM users WHERE LOWER(email) = LOWER(?);', [email.trim()]);
  if (existing) {
    res.status(409).json({ success: false, message: 'Email sudah terdaftar.' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const now = new Date().toISOString();

  try {
    const result = await transaction(async () => {
      const resInsert = await execute(`
        INSERT INTO users (email, password_hash, name, role, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, 1, ?, ?);
      `, [email.trim(), hash, name.trim(), role, now, now]);

      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'USER_CREATE', 'USER', ?, ?, ?, ?);
      `, [
        req.user!.id, req.user!.name, req.user!.role,
        resInsert.lastInsertRowid.toString(),
        `Membuat user baru: ${name.trim()} (${email.trim()}) dengan role ${role}`,
        req.ip || '127.0.0.1',
        now
      ]);

      return resInsert.lastInsertRowid;
    });

    res.status(201).json({ success: true, message: 'Pengguna berhasil dibuat.', id: result });
  } catch (err: any) {
    console.error('Error creating user:', err);
    res.status(500).json({ success: false, message: 'Gagal membuat pengguna: ' + err.message });
  }
});

// PATCH update user details / status
router.patch('/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, email, role, is_active } = req.body;

  const targetUser = await queryOne<{ id: number; name: string; email: string; role: string; is_active: number }>('SELECT * FROM users WHERE id = ?;', [id]);
  if (!targetUser) {
    res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    return;
  }

  // Safety protection: Do not allow deactivating or demoting the last active Admin
  if (targetUser.role === 'Admin' && (is_active === 0 || (role !== undefined && role !== 'Admin'))) {
    const activeAdminCount = await queryOne<{ count: number | string }>(
      "SELECT count(*) as count FROM users WHERE role = 'Admin' AND is_active = 1;"
    );
    if (activeAdminCount && Number(activeAdminCount.count) <= 1) {
      res.status(400).json({
        success: false,
        message: 'Tidak dapat menonaktifkan atau mengubah role Admin terakhir. Sistem memerlukan minimal satu Admin aktif.'
      });
      return;
    }
  }

  const updates: string[] = ['updated_at = ?'];
  const params: any[] = [new Date().toISOString()];

  if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
  if (email !== undefined) {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      res.status(400).json({ success: false, message: 'Format email tidak valid.' });
      return;
    }
    const duplicate = await queryOne<{ id: number }>('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?;', [trimmedEmail, id]);
    if (duplicate) {
      res.status(409).json({ success: false, message: 'Email sudah terdaftar untuk pengguna lain.' });
      return;
    }
    updates.push('email = ?');
    params.push(trimmedEmail);
  }
  if (role !== undefined && ['Admin', 'Coordinator', 'Teknisi', 'Vendor'].includes(role)) { updates.push('role = ?'); params.push(role); }
  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

  params.push(id);
  await execute(`UPDATE users SET ${updates.join(', ')} WHERE id = ?;`, params);

  const now = new Date().toISOString();
  await execute(`
    INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, 'USER_UPDATE', 'USER', ?, ?, ?, ?);
  `, [
    req.user!.id, req.user!.name, req.user!.role,
    id.toString(),
    `Mengubah data pengguna ID ${id} (${targetUser.name})`,
    req.ip || '127.0.0.1',
    now
  ]);

  res.json({ success: true, message: 'Data pengguna berhasil diperbarui.' });
});

// POST reset password
router.post('/:id/reset-password', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { new_password } = req.body;

  if (!new_password || new_password.trim().length < 6) {
    res.status(400).json({ success: false, message: 'Password baru minimal harus 6 karakter.' });
    return;
  }

  const targetUser = await queryOne<{ id: number; name: string }>('SELECT id, name FROM users WHERE id = ?;', [id]);
  if (!targetUser) {
    res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    return;
  }

  const hash = bcrypt.hashSync(new_password.trim(), 10);
  const now = new Date().toISOString();

  await execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?;', [hash, now, id]);

  await execute(`
    INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, 'USER_PASSWORD_RESET', 'USER', ?, ?, ?, ?);
  `, [
    req.user!.id, req.user!.name, req.user!.role,
    id.toString(),
    `Reset password untuk pengguna ID ${id} (${targetUser.name})`,
    req.ip || '127.0.0.1',
    now
  ]);

  res.json({ success: true, message: `Password pengguna ${targetUser.name} berhasil direset.` });
});

export default router;
