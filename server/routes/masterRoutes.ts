import { Router, Request, Response } from 'express';
import { execute, queryAll, queryOne, transaction } from '../db.js';
import { requireAdminOrCoordinator, requireAuth } from '../middleware/auth.js';

const router = Router();

// ===================== PUBLIC / AUTH LISTINGS =====================

// GET all master data bundle in 1 quick call for forms
router.get('/all', requireAuth, async (req: Request, res: Response) => {
  const showAll = req.query.all === 'true' || req.query.include_all === 'true';
  const activeWhere = showAll ? '' : 'WHERE is_active = 1';
  const unitsWhere = showAll ? '' : 'WHERE u.is_active = 1';

  const vendors = await queryAll(`SELECT id, name, unit_type, is_active FROM vendors ${activeWhere} ORDER BY id ASC;`);
  const units = await queryAll(`
    SELECT u.*, v.name as vendor_name
    FROM units u
    JOIN vendors v ON u.vendor_id = v.id
    ${unitsWhere}
    ORDER BY u.name ASC;
  `);
  const problemTypes = await queryAll(`SELECT * FROM problem_types ${activeWhere} ORDER BY id ASC;`);
  const breakdownTypes = await queryAll(`SELECT * FROM breakdown_types ${activeWhere} ORDER BY id ASC;`);
  const problemDetails = await queryAll(`
    SELECT pd.id, pd.name, pd.unit_type, pd.problem_type_id, pd.breakdown_type_id, pd.vendor_id, pd.is_active,
           pt.name as problem_type_name, 
           bt.name as breakdown_type_name,
           v.name as vendor_name,
           COALESCE(v.name, pd.applicable_vendor) as applicable_vendor
    FROM problem_details pd
    LEFT JOIN problem_types pt ON pd.problem_type_id = pt.id
    LEFT JOIN breakdown_types bt ON pd.breakdown_type_id = bt.id
    LEFT JOIN vendors v ON pd.vendor_id = v.id
    ${showAll ? '' : 'WHERE pd.is_active = 1'}
    ORDER BY pd.unit_type ASC, pd.name ASC;
  `);
  const errorCodes = await queryAll(`SELECT * FROM error_codes ${activeWhere} ORDER BY code ASC;`);
  const components = await queryAll(`SELECT * FROM components ${activeWhere} ORDER BY sort_order ASC, name ASC;`);

  // Active users as reporters / technicians (exclude Vendor role)
  const dbUsers = await queryAll<{ name: string }>(
    "SELECT name FROM users WHERE is_active = 1 AND LOWER(COALESCE(role, '')) != 'vendor' ORDER BY name ASC;"
  );
  const reporters = dbUsers.length > 0
    ? dbUsers.map((u) => u.name)
    : ['Aria Pratama', 'Bima Santoso', 'Citra Dewi', 'Dimas Wijaya', 'Elena Kusuma'];

  res.json({
    success: true,
    data: {
      vendors,
      units,
      problemTypes,
      breakdownTypes,
      problemDetails,
      errorCodes,
      components,
      reporters
    }
  });
});

// ===================== VENDORS =====================
router.get('/vendors', requireAuth, async (req: Request, res: Response) => {
  const includeInactive = req.query.all === 'true';
  const sql = includeInactive 
    ? 'SELECT id, name, unit_type, is_active FROM vendors ORDER BY id ASC;' 
    : 'SELECT id, name, unit_type, is_active FROM vendors WHERE is_active = 1 ORDER BY id ASC;';
  const vendors = await queryAll(sql);
  res.json({ success: true, data: vendors });
});

router.post('/vendors', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { name, unit_type } = req.body;
  if (!name || !unit_type) {
    res.status(400).json({ success: false, message: 'Nama vendor dan jenis unit wajib diisi.' });
    return;
  }
  try {
    const result = await execute('INSERT INTO vendors (name, unit_type, is_active) VALUES (?, ?, 1);', [name.trim(), unit_type]);
    res.status(201).json({ success: true, message: 'Vendor berhasil ditambahkan.', id: result.lastInsertRowid });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal menambah vendor: ' + err.message });
  }
});

router.patch('/vendors/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, unit_type, is_active } = req.body;
  const vendor = await queryOne<{ id: number; name: string }>('SELECT id, name FROM vendors WHERE id = ?;', [id]);
  if (!vendor) {
    res.status(404).json({ success: false, message: 'Vendor tidak ditemukan.' });
    return;
  }
  const updates: string[] = [];
  const params: any[] = [];
  if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
  if (unit_type !== undefined) { updates.push('unit_type = ?'); params.push(unit_type); }
  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
  params.push(id);
  try {
    await execute(`UPDATE vendors SET ${updates.join(', ')} WHERE id = ?;`, params);

    // Automatically update applicable_vendor in problem_details if vendor name was updated
    if (name !== undefined && name.trim() !== vendor.name) {
      await execute(
        `UPDATE problem_details 
         SET applicable_vendor = ? 
         WHERE vendor_id = ? OR LOWER(TRIM(applicable_vendor)) = LOWER(TRIM(?));`,
        [name.trim(), id, vendor.name]
      );
    }

    res.json({ success: true, message: 'Vendor berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal memperbarui vendor: ' + err.message });
  }
});

// ===================== UNITS =====================
router.get('/units', requireAuth, async (req: Request, res: Response) => {
  const { vendor_id, all } = req.query;
  const conditions: string[] = [];
  const params: any[] = [];
  if (all !== 'true') {
    conditions.push('u.is_active = 1');
  }
  if (vendor_id) {
    conditions.push('u.vendor_id = ?');
    params.push(parseInt(vendor_id as string, 10));
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT u.*, v.name as vendor_name
    FROM units u
    JOIN vendors v ON u.vendor_id = v.id
    ${where}
    ORDER BY u.name ASC;
  `;
  const units = await queryAll(sql, params);
  res.json({ success: true, data: units });
});

router.post('/units', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { name, vendor_id, unit_type, area } = req.body;
  if (!name || !vendor_id || !unit_type) {
    res.status(400).json({ success: false, message: 'Nama unit, vendor, dan jenis unit wajib diisi.' });
    return;
  }
  try {
    const result = await execute(
      'INSERT INTO units (name, vendor_id, unit_type, area, is_active) VALUES (?, ?, ?, ?, 1);',
      [name.trim(), parseInt(vendor_id, 10), unit_type, area ? area.trim() : null]
    );
    res.status(201).json({ success: true, message: 'Unit berhasil ditambahkan.', id: result.lastInsertRowid });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal menambah unit: ' + err.message });
  }
});

router.patch('/units/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, vendor_id, unit_type, area, is_active } = req.body;
  const unit = await queryOne('SELECT id FROM units WHERE id = ?;', [id]);
  if (!unit) {
    res.status(404).json({ success: false, message: 'Unit tidak ditemukan.' });
    return;
  }
  const updates: string[] = [];
  const params: any[] = [];
  if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
  if (vendor_id !== undefined) { updates.push('vendor_id = ?'); params.push(parseInt(vendor_id, 10)); }
  if (unit_type !== undefined) { updates.push('unit_type = ?'); params.push(unit_type); }
  if (area !== undefined) { updates.push('area = ?'); params.push(area ? area.trim() : null); }
  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
  params.push(id);
  await execute(`UPDATE units SET ${updates.join(', ')} WHERE id = ?;`, params);
  res.json({ success: true, message: 'Unit berhasil diperbarui.' });
});

router.delete('/units/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  if (!/^\d+$/.test(req.params.id)) {
    res.status(400).json({ success: false, message: 'ID unit tidak valid.' });
    return;
  }
  const id = Number(req.params.id);
  try {
    const unit = await queryOne<{ id: number; name: string }>('SELECT id, name FROM units WHERE id = ?;', [id]);
    if (!unit) {
      res.status(404).json({ success: false, message: 'Unit tidak ditemukan.' });
      return;
    }

    const ticketRef = await queryOne<{ c: string | number }>('SELECT COUNT(*) as c FROM tickets WHERE unit_id = ?;', [id]);
    const partRef = await queryOne<{ c: string | number }>('SELECT COUNT(*) as c FROM part_replacements WHERE unit_id = ?;', [id]);
    const ticketCount = Number(ticketRef?.c || 0);
    const partCount = Number(partRef?.c || 0);

    if (ticketCount > 0 || partCount > 0) {
      const refs: string[] = [];
      if (ticketCount > 0) refs.push(`${ticketCount} tiket`);
      if (partCount > 0) refs.push(`${partCount} laporan part replacement`);
      res.status(400).json({
        success: false,
        message: `Unit "${unit.name}" tidak dapat dihapus karena masih digunakan di ${refs.join(' dan ')}. Gunakan tombol Deactivate untuk menonaktifkan unit ini.`
      });
      return;
    }

    await execute('DELETE FROM units WHERE id = ?;', [id]);
    res.json({ success: true, message: 'Unit berhasil dihapus.' });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(400).json({
        success: false,
        message: 'Unit tidak dapat dihapus karena masih digunakan oleh data lain. Gunakan tombol Deactivate untuk menonaktifkannya.'
      });
      return;
    }
    res.status(500).json({ success: false, message: 'Gagal menghapus unit.' });
  }
});

// ===================== PROBLEM TYPES =====================
router.get('/problem-types', requireAuth, async (req: Request, res: Response) => {
  const pts = await queryAll('SELECT * FROM problem_types WHERE is_active = 1 ORDER BY id ASC;');
  res.json({ success: true, data: pts });
});

// ===================== BREAKDOWN TYPES =====================
router.get('/breakdown-types', requireAuth, async (req: Request, res: Response) => {
  const bts = await queryAll('SELECT * FROM breakdown_types WHERE is_active = 1 ORDER BY id ASC;');
  res.json({ success: true, data: bts });
});

// ===================== PROBLEM DETAILS =====================
router.get('/problem-details', requireAuth, async (req: Request, res: Response) => {
  const { problem_type_id, breakdown_type_id, unit_type, all } = req.query;
  const conditions: string[] = all === 'true' ? [] : ['pd.is_active = 1'];
  const params: any[] = [];
  if (problem_type_id) {
    conditions.push('pd.problem_type_id = ?');
    params.push(parseInt(problem_type_id as string, 10));
  }
  if (breakdown_type_id) {
    conditions.push('pd.breakdown_type_id = ?');
    params.push(parseInt(breakdown_type_id as string, 10));
  }
  if (unit_type) {
    conditions.push('pd.unit_type = ?');
    params.push(unit_type as string);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT pd.id, pd.name, pd.unit_type, pd.problem_type_id, pd.breakdown_type_id, pd.vendor_id, pd.is_active,
           pt.name as problem_type_name, 
           bt.name as breakdown_type_name,
           v.name as vendor_name,
           COALESCE(v.name, pd.applicable_vendor) as applicable_vendor
    FROM problem_details pd
    LEFT JOIN problem_types pt ON pd.problem_type_id = pt.id
    LEFT JOIN breakdown_types bt ON pd.breakdown_type_id = bt.id
    LEFT JOIN vendors v ON pd.vendor_id = v.id
    ${where} 
    ORDER BY pd.unit_type ASC, pd.name ASC;
  `;
  const details = await queryAll(sql, params);
  res.json({ success: true, data: details });
});

router.post('/problem-details', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { problem_type_id, breakdown_type_id, name, unit_type, applicable_vendor, vendor_id } = req.body;
  if (!name || !name.trim()) {
    res.status(400).json({ success: false, message: 'Nama unit finding wajib diisi.' });
    return;
  }
  const ptId = problem_type_id ? parseInt(problem_type_id, 10) : 1;
  const btId = breakdown_type_id ? parseInt(breakdown_type_id, 10) : null;
  const resolvedUnitType = unit_type === 'Eskalator' ? 'Eskalator' : 'Elevator';
  
  let vId: number | null = (vendor_id !== undefined && vendor_id !== null && vendor_id !== '') ? parseInt(vendor_id, 10) : null;
  let vendorName: string | null = applicable_vendor && applicable_vendor.trim() ? applicable_vendor.trim() : null;

  if (vId && !vendorName) {
    const v = await queryOne<{ name: string }>('SELECT name FROM vendors WHERE id = ?;', [vId]);
    if (v) vendorName = v.name;
  } else if (!vId && vendorName) {
    const v = await queryOne<{ id: number }>('SELECT id FROM vendors WHERE LOWER(TRIM(name)) = LOWER(TRIM(?));', [vendorName]);
    if (v) vId = v.id;
  }

  try {
    const result = await execute(
      'INSERT INTO problem_details (problem_type_id, breakdown_type_id, name, unit_type, applicable_vendor, vendor_id, is_active) VALUES (?, ?, ?, ?, ?, ?, 1);',
      [ptId, btId, name.trim(), resolvedUnitType, vendorName, vId]
    );
    res.status(201).json({ success: true, message: 'Unit Finding berhasil ditambahkan.', id: result.lastInsertRowid });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal menambah unit finding: ' + err.message });
  }
});

router.patch('/problem-details/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, unit_type, problem_type_id, breakdown_type_id, applicable_vendor, vendor_id, is_active } = req.body;

  const target = await queryOne('SELECT id FROM problem_details WHERE id = ?;', [id]);
  if (!target) {
    res.status(404).json({ success: false, message: 'Unit Finding tidak ditemukan.' });
    return;
  }

  const updates: string[] = [];
  const params: any[] = [];
  if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
  if (unit_type !== undefined) { updates.push('unit_type = ?'); params.push(unit_type === 'Eskalator' ? 'Eskalator' : 'Elevator'); }
  if (problem_type_id !== undefined) { updates.push('problem_type_id = ?'); params.push(parseInt(problem_type_id, 10)); }
  if (breakdown_type_id !== undefined) { updates.push('breakdown_type_id = ?'); params.push(breakdown_type_id ? parseInt(breakdown_type_id, 10) : null); }
  
  if (vendor_id !== undefined || applicable_vendor !== undefined) {
    let vId: number | null = (vendor_id !== undefined && vendor_id !== null && vendor_id !== '') ? parseInt(vendor_id, 10) : null;
    let vendorName: string | null = applicable_vendor && applicable_vendor.trim() ? applicable_vendor.trim() : null;

    if (vId && !vendorName) {
      const v = await queryOne<{ name: string }>('SELECT name FROM vendors WHERE id = ?;', [vId]);
      if (v) vendorName = v.name;
    } else if (!vId && vendorName) {
      const v = await queryOne<{ id: number }>('SELECT id FROM vendors WHERE LOWER(TRIM(name)) = LOWER(TRIM(?));', [vendorName]);
      if (v) vId = v.id;
    }

    updates.push('vendor_id = ?');
    params.push(vId);
    updates.push('applicable_vendor = ?');
    params.push(vendorName);
  }

  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

  params.push(id);
  try {
    await execute(`UPDATE problem_details SET ${updates.join(', ')} WHERE id = ?;`, params);
    res.json({ success: true, message: 'Unit Finding berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal memperbarui unit finding: ' + err.message });
  }
});

router.delete('/problem-details/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  try {
    await execute('DELETE FROM problem_details WHERE id = ?;', [id]);
    res.json({ success: true, message: 'Unit Finding berhasil dihapus.' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal menghapus unit finding: ' + err.message });
  }
});

// ===================== ERROR CODES =====================
router.get('/error-codes', requireAuth, async (req: Request, res: Response) => {
  const codes = await queryAll('SELECT * FROM error_codes WHERE is_active = 1 ORDER BY code ASC;');
  res.json({ success: true, data: codes });
});

router.post('/error-codes', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { code, description } = req.body;
  if (!code) {
    res.status(400).json({ success: false, message: 'Kode error wajib diisi.' });
    return;
  }
  try {
    const result = await execute('INSERT INTO error_codes (code, description, is_active) VALUES (?, ?, 1);', [code.trim().toUpperCase(), description ? description.trim() : null]);
    res.status(201).json({ success: true, message: 'Error code berhasil ditambahkan.', id: result.lastInsertRowid });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Error code sudah ada atau tidak valid.' });
  }
});

router.patch('/error-codes/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { code, description, is_active } = req.body;
  const updates: string[] = [];
  const params: any[] = [];
  if (code !== undefined) { updates.push('code = ?'); params.push(code.trim().toUpperCase()); }
  if (description !== undefined) { updates.push('description = ?'); params.push(description.trim()); }
  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
  params.push(id);
  await execute(`UPDATE error_codes SET ${updates.join(', ')} WHERE id = ?;`, params);
  res.json({ success: true, message: 'Error code berhasil diperbarui.' });
});

// ===================== COMPONENTS =====================
router.get('/components', requireAuth, async (req: Request, res: Response) => {
  const { unit_type, all } = req.query;
  const conditions: string[] = [];
  const params: any[] = [];
  if (all !== 'true') {
    conditions.push('is_active = 1');
  }
  if (unit_type && (unit_type === 'Elevator' || unit_type === 'Eskalator')) {
    conditions.push('unit_type = ?');
    params.push(unit_type);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const comps = await queryAll(`SELECT * FROM components ${where} ORDER BY unit_type ASC, sort_order ASC, name ASC;`, params);
  res.json({ success: true, data: comps });
});

router.post('/components', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { name, unit_type, sort_order } = req.body;
  if (!name || !name.trim()) {
    res.status(400).json({ success: false, message: 'Nama komponen wajib diisi.' });
    return;
  }
  const resolvedUnitType = unit_type === 'Elevator' ? 'Elevator' : 'Eskalator';
  try {
    const result = await execute(
      'INSERT INTO components (name, unit_type, sort_order, is_active) VALUES (?, ?, ?, 1);',
      [name.trim(), resolvedUnitType, sort_order ? parseInt(sort_order, 10) : 50]
    );
    res.status(201).json({ success: true, message: 'Komponen berhasil ditambahkan.', id: result.lastInsertRowid });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Komponen sudah ada.' });
  }
});

router.patch('/components/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, unit_type, sort_order, is_active } = req.body;
  const updates: string[] = [];
  const params: any[] = [];
  if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
  if (unit_type !== undefined) { updates.push('unit_type = ?'); params.push(unit_type === 'Elevator' ? 'Elevator' : 'Eskalator'); }
  if (sort_order !== undefined) { updates.push('sort_order = ?'); params.push(parseInt(sort_order, 10)); }
  if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
  if (updates.length === 0) {
    res.json({ success: true, message: 'Tidak ada perubahan.' });
    return;
  }
  params.push(id);
  try {
    await execute(`UPDATE components SET ${updates.join(', ')} WHERE id = ?;`, params);
    res.json({ success: true, message: 'Komponen berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal memperbarui komponen: ' + err.message });
  }
});

router.delete('/components/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID komponen tidak valid.' });
    return;
  }
  try {
    const existing = await queryOne<{ id: number }>('SELECT id FROM components WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Komponen tidak ditemukan.' });
      return;
    }
    await execute('DELETE FROM components WHERE id = ?;', [id]);
    res.json({ success: true, message: 'Komponen berhasil dihapus.' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: 'Gagal menghapus komponen: ' + err.message });
  }
});

export default router;
