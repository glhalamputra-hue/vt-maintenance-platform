import { Router, Request, Response } from 'express';
import { execute, queryAll, queryOne, transaction } from '../db.js';
import { isAdminOrCoordinator, requireAdminOrCoordinator, requireAuth, requireCoordinator } from '../middleware/auth.js';
import { syncTicketToPartReplacement } from '../services/partSyncService.js';

const router = Router();
const ALLOWED_COORDINATOR_CATEGORIES = ['Inconvenience', 'Breakdown', 'Eksternal'] as const;

function getWIBDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function getWIBTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

function isEscalatorShutdownTriggerFinding(finding: string): boolean {
  const norm = finding.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  return (
    norm.includes('keluhan operasional') ||
    norm.includes('keluhan oprasional') ||
    norm.includes('lainnya') ||
    norm.includes('lainya') ||
    norm === 'noise motor' ||
    norm.includes('handrail tersendat') ||
    norm.includes('off 1x')
  );
}

function parseEscalatorShutdownFlag(value: unknown): 0 | 1 | null {
  if (value === 1 || value === '1' || value === true || value === 'Yes') return 1;
  if (value === 0 || value === '0' || value === false || value === 'No') return 0;
  return null;
}

// GET all tickets with filtering, search, and pagination
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const {
    status,
    vendor_id,
    unit_id,
    problem_type_id,
    search,
    reporter_name,
    closed_by,
    start_date,
    end_date,
    approval_status,
    coordinator_category,
    sort_by = 't.id',
    sort_dir = 'DESC',
    page = '1',
    limit
  } = req.query;

  const conditions: string[] = [];
  const params: any[] = [];

  if (status && (status === 'OPEN' || status === 'CLOSE')) {
    conditions.push('t.status = ?');
    params.push(status);
  }

  if (approval_status && (approval_status === 'Approved' || approval_status === 'Pending Approval')) {
    conditions.push('t.approval_status = ?');
    params.push(approval_status);
  }

  if (coordinator_category) {
    const cat = String(coordinator_category).trim();
    if (cat === 'uncategorized') {
      conditions.push("t.status = 'CLOSE' AND t.approval_status = 'Approved' AND (t.coordinator_category IS NULL OR t.coordinator_category = '')");
    } else if (ALLOWED_COORDINATOR_CATEGORIES.includes(cat as any)) {
      conditions.push('t.coordinator_category = ?');
      params.push(cat);
    }
  }

  if (vendor_id) {
    const rawVendorId = String(vendor_id).trim();
    if (rawVendorId.includes(',')) {
      const vIds = rawVendorId.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n));
      if (vIds.length > 0) {
        conditions.push(`t.vendor_id IN (${vIds.map(() => '?').join(', ')})`);
        params.push(...vIds);
      }
    } else {
      conditions.push('t.vendor_id = ?');
      params.push(parseInt(rawVendorId, 10));
    }
  }

  if (req.query.vendor_group) {
    const vg = String(req.query.vendor_group).toLowerCase().trim();
    if (vg === 'vertex') {
      conditions.push('UPPER(v.name) LIKE ?');
      params.push('%VERTEX%');
    } else if (vg === 'apex') {
      conditions.push('UPPER(v.name) LIKE ?');
      params.push('%APEX%');
    } else if (vg === 'kinetix') {
      conditions.push('UPPER(v.name) LIKE ?');
      params.push('%KINETIX%');
    }
  }

  if (req.query.area) {
    conditions.push('u.area = ?');
    params.push(req.query.area as string);
  }

  if (req.query.aging) {
    const ag = String(req.query.aging).toLowerCase().trim();
    if (!status) {
      conditions.push("t.status = 'OPEN'");
    }
    if (ag === 'under24h' || ag === 'under24') {
      conditions.push("EXTRACT(EPOCH FROM (NOW() - (t.problem_date || ' ' || COALESCE(NULLIF(t.problem_time, ''), '00:00'))::timestamp)) / 3600 < 24");
    } else if (ag === '1to3d' || ag === '1to3') {
      conditions.push("EXTRACT(EPOCH FROM (NOW() - (t.problem_date || ' ' || COALESCE(NULLIF(t.problem_time, ''), '00:00'))::timestamp)) / 3600 >= 24");
      conditions.push("EXTRACT(EPOCH FROM (NOW() - (t.problem_date || ' ' || COALESCE(NULLIF(t.problem_time, ''), '00:00'))::timestamp)) / 3600 <= 72");
    } else if (ag === 'over3d' || ag === 'over3') {
      conditions.push("EXTRACT(EPOCH FROM (NOW() - (t.problem_date || ' ' || COALESCE(NULLIF(t.problem_time, ''), '00:00'))::timestamp)) / 3600 > 72");
    }
  }

  if (unit_id) {
    conditions.push('t.unit_id = ?');
    params.push(parseInt(unit_id as string, 10));
  }

  if (problem_type_id) {
    conditions.push('t.problem_type_id = ?');
    params.push(parseInt(problem_type_id as string, 10));
  }

  if (reporter_name) {
    conditions.push('t.reporter_name = ?');
    params.push(reporter_name as string);
  }

  if (closed_by) {
    conditions.push('t.closed_by = ?');
    params.push(closed_by as string);
  }

  if (start_date) {
    conditions.push('t.problem_date >= ?');
    params.push(start_date as string);
  }

  if (end_date) {
    conditions.push('t.problem_date <= ?');
    params.push(end_date as string);
  }

  if (search) {
    const q = `%${(search as string).trim()}%`;
    conditions.push(`(
      t.ticket_number LIKE ? OR
      u.name LIKE ? OR
      v.name LIKE ? OR
      t.problem_detail_text LIKE ? OR
      t.additional_finding LIKE ? OR
      t.reporter_name LIKE ? OR
      t.closed_by LIKE ? OR
      t.progress LIKE ?
    )`);
    params.push(q, q, q, q, q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Get total count
  const countSql = `
    SELECT COUNT(*) as total
    FROM tickets t
    LEFT JOIN units u ON t.unit_id = u.id
    LEFT JOIN vendors v ON t.vendor_id = v.id
    LEFT JOIN problem_types pt ON t.problem_type_id = pt.id
    ${whereClause}
  `;
  const totalRow = await queryOne<{ total: number | string }>(countSql, params);
  const total = totalRow ? Number(totalRow.total) : 0;

  const pageNum = Math.max(1, parseInt(page as string, 10));
  const limitNum =
    limit === 'all' || !limit
      ? 1000
      : Math.max(1, Math.min(2000, parseInt(limit as string, 10)));
  const offset = (pageNum - 1) * limitNum;

  // Safe sorting
  const allowedSortCols: Record<string, string> = {
    'id': 't.id',
    'ticket_number': 't.ticket_number',
    'problem_date': 't.problem_date',
    'status': 't.status',
    'vendor': 'v.name',
    'unit': 'u.name'
  };
  const sortCol = allowedSortCols[sort_by as string] || 't.id';
  const sortDirection = (sort_dir as string).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const sql = `
    SELECT 
      t.*,
      v.name as vendor_name,
      u.name as unit_name,
      u.area as unit_area,
      pt.name as problem_type_name,
      bt.name as breakdown_type_name,
      creator.name as created_by_name,
      closer.name as closed_by_user_name,
      COALESCE(t.rejected_by, (SELECT changed_by_name FROM status_histories WHERE ticket_id = t.id AND to_status = 'REJECT' ORDER BY id DESC LIMIT 1)) as rejected_by,
      COALESCE(t.rejected_at, (SELECT created_at FROM status_histories WHERE ticket_id = t.id AND to_status = 'REJECT' ORDER BY id DESC LIMIT 1)) as rejected_at
    FROM tickets t
    LEFT JOIN vendors v ON t.vendor_id = v.id
    LEFT JOIN units u ON t.unit_id = u.id
    LEFT JOIN problem_types pt ON t.problem_type_id = pt.id
    LEFT JOIN breakdown_types bt ON t.breakdown_type_id = bt.id
    LEFT JOIN users creator ON t.created_by_user_id = creator.id
    LEFT JOIN users closer ON t.closed_by_user_id = closer.id
    ${whereClause}
    ORDER BY ${sortCol} ${sortDirection}
    LIMIT ${limitNum} OFFSET ${offset};
  `;

  const tickets = await queryAll(sql, params);

  res.json({
    success: true,
    data: tickets,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    }
  });
});

// GET next available sequential ticket number (e.g. TK-261101-001)
router.get('/next-number', requireAuth, async (req: Request, res: Response) => {
  const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
  const dateClean = dateStr.replace(/-/g, '').slice(2);
  const prefix = `TK-${dateClean}-`;

  const rows = await queryAll<{ ticket_number: string }>(
    `SELECT ticket_number FROM tickets WHERE ticket_number LIKE ? ORDER BY id DESC LIMIT 50;`,
    [`${prefix}%`]
  );

  let nextSequence = 1;
  if (rows && rows.length > 0) {
    for (const r of rows) {
      const parts = r.ticket_number.split('-');
      if (parts.length >= 3) {
        const seq = parseInt(parts[2], 10);
        if (!isNaN(seq) && seq >= nextSequence) {
          nextSequence = seq + 1;
        }
      }
    }
  }

  const nextNumber = `${prefix}${nextSequence.toString().padStart(3, '0')}`;
  res.json({ success: true, nextNumber });
});

// GET check if ticket number exists (must be before /:id)
router.get('/check-number', requireAuth, async (req: Request, res: Response) => {
  const number = (req.query.number as string || '').trim();
  if (!number) {
    res.json({ exists: false });
    return;
  }
  const existing = await queryOne<{ id: number }>('SELECT id FROM tickets WHERE LOWER(ticket_number) = LOWER(?);', [number]);
  res.json({ exists: !!existing });
});

// GET single ticket by ID
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const ticket = await queryOne(`
    SELECT 
      t.*,
      v.name as vendor_name,
      u.name as unit_name,
      u.area as unit_area,
      pt.name as problem_type_name,
      bt.name as breakdown_type_name,
      creator.name as created_by_name,
      closer.name as closed_by_user_name,
      COALESCE(t.rejected_by, (SELECT changed_by_name FROM status_histories WHERE ticket_id = t.id AND to_status = 'REJECT' ORDER BY id DESC LIMIT 1)) as rejected_by,
      COALESCE(t.rejected_at, (SELECT created_at FROM status_histories WHERE ticket_id = t.id AND to_status = 'REJECT' ORDER BY id DESC LIMIT 1)) as rejected_at
    FROM tickets t
    LEFT JOIN vendors v ON t.vendor_id = v.id
    LEFT JOIN units u ON t.unit_id = u.id
    LEFT JOIN problem_types pt ON t.problem_type_id = pt.id
    LEFT JOIN breakdown_types bt ON t.breakdown_type_id = bt.id
    LEFT JOIN users creator ON t.created_by_user_id = creator.id
    LEFT JOIN users closer ON t.closed_by_user_id = closer.id
    WHERE t.id = ?;
  `, [id]);

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  const problemDetails = (await queryAll<{ detail_text: string }>(
    'SELECT detail_text FROM ticket_problem_details WHERE ticket_id = ?;',
    [id]
  )).map(d => d.detail_text);

  const statusHistories = await queryAll(
    'SELECT * FROM status_histories WHERE ticket_id = ? ORDER BY id DESC;',
    [id]
  );

  const closureHistories = await queryAll(
    'SELECT * FROM ticket_closure_histories WHERE ticket_id = ? ORDER BY id DESC;',
    [id]
  );

  res.json({
    success: true,
    data: {
      ...ticket,
      problem_details: problemDetails,
      status_histories: statusHistories,
      closure_histories: closureHistories
    }
  });
});

// POST create new problem ticket (Supports status: OPEN or CLOSE)
router.post('/', requireAuth, async (req: Request, res: Response) => {
  // Vendor role is strictly monitoring only: cannot create tickets
  if (req.user?.role === 'Vendor') {
    res.status(403).json({ success: false, message: 'Akses ditolak. Role Vendor hanya memiliki hak akses monitoring dan tidak dapat membuat tiket baru.' });
    return;
  }
  const {
    ticket_number,
    problem_date,
    problem_time,
    unit_type,
    vendor_id,
    unit_id,
    problem_type_id,
    breakdown_type_id,
    finding_category,
    problem_detail_text,
    problem_details,
    additional_finding,
    reporter_name,
    is_entrapment,
    entrapment_passenger_count,
    entrapment_duration,
    is_escalator_shutdown,
    last_pm_date,
    status: reqStatus,
    auto_close,
    progress,
    component,
    error_code,
    closed_by,
    close_date,
    close_time
  } = req.body;

  // Determine whether this is a direct close
  const trimmedProgress = typeof progress === 'string' ? progress.trim() : '';
  const isDirectClose = reqStatus === 'CLOSE' || auto_close === true;
  const initialStatus = isDirectClose ? 'CLOSE' : 'OPEN';

  // Validation
  if (!ticket_number || !ticket_number.trim()) {
    res.status(400).json({ success: false, message: 'Nomor tiket wajib diisi.' });
    return;
  }
  if (!last_pm_date || !last_pm_date.trim()) {
    res.status(400).json({ success: false, message: 'Tanggal Last Preventive Maintenance (Last PM) wajib diisi.' });
    return;
  }
  if (!problem_date || !problem_time) {
    res.status(400).json({ success: false, message: 'Tanggal dan waktu kejadian wajib diisi.' });
    return;
  }
  if (!unit_type || !['Elevator', 'Eskalator'].includes(unit_type)) {
    res.status(400).json({ success: false, message: 'Jenis unit wajib dipilih (Elevator / Eskalator).' });
    return;
  }
  if (!vendor_id || !unit_id) {
    res.status(400).json({ success: false, message: 'Vendor dan unit wajib dipilih.' });
    return;
  }
  if (!reporter_name || !reporter_name.trim()) {
    res.status(400).json({ success: false, message: 'Nama pelapor wajib diisi.' });
    return;
  }

  // If direct close is requested, progress is mandatory
  if (isDirectClose && (!progress || !progress.trim())) {
    res.status(400).json({ success: false, message: 'Progress pekerjaan wajib diisi untuk langsung menyelesaikan (CLOSE) tiket.' });
    return;
  }

  // Check unique ticket_number
  const existingTicket = await queryOne('SELECT id FROM tickets WHERE LOWER(ticket_number) = LOWER(?);', [ticket_number.trim()]);
  if (existingTicket) {
    res.status(409).json({ success: false, message: 'Nomor tiket sudah terdaftar. Silakan masukkan nomor tiket yang berbeda.' });
    return;
  }

  // Validate unit belongs to vendor
  const unit = await queryOne<{ id: number; vendor_id: number; unit_type: string }>(
    'SELECT id, vendor_id, unit_type FROM units WHERE id = ?;',
    [unit_id]
  );
  if (!unit || unit.vendor_id !== parseInt(vendor_id, 10)) {
    res.status(400).json({ success: false, message: 'Unit yang dipilih tidak sesuai dengan vendor terpilih.' });
    return;
  }

  // Fallback for legacy problem_type_id
  let resolvedProblemTypeId = problem_type_id ? parseInt(problem_type_id, 10) : 1;
  const pType = await queryOne<{ id: number; name: string }>('SELECT id, name FROM problem_types WHERE id = ?;', [resolvedProblemTypeId]);
  if (!pType) {
    resolvedProblemTypeId = 1;
  }

  // Detail problem text compilation
  let detailSummary = problem_detail_text ? (Array.isArray(problem_detail_text) ? problem_detail_text.join(', ') : problem_detail_text.trim()) : '';
  let detailsArray: string[] = Array.isArray(problem_details) 
    ? problem_details.filter(d => typeof d === 'string' && d.trim().length > 0) 
    : (Array.isArray(finding_category) ? finding_category.filter(d => typeof d === 'string' && d.trim().length > 0) : []);
  if (detailsArray.length > 0) {
    if (!detailSummary) {
      detailSummary = detailsArray.join(', ');
    }
  }

  const finalFindingCategory = Array.isArray(finding_category)
    ? finding_category.filter(Boolean).join(', ')
    : (finding_category ? finding_category.trim() : (detailSummary || 'Temuan Operasional'));

  if (!detailSummary) {
    detailSummary = finalFindingCategory;
  }

  const findingItemsForShutdownCheck = detailsArray.length > 0
    ? detailsArray
    : finalFindingCategory.split(',').map((s: string) => s.trim()).filter(Boolean);
  const requiresEscalatorShutdown =
    unit_type === 'Eskalator' &&
    findingItemsForShutdownCheck.some((item: string) => isEscalatorShutdownTriggerFinding(item));
  const resolvedEscalatorShutdown = requiresEscalatorShutdown
    ? parseEscalatorShutdownFlag(is_escalator_shutdown)
    : null;

  if (requiresEscalatorShutdown && resolvedEscalatorShutdown === null) {
    res.status(400).json({
      success: false,
      message: 'Please indicate whether the escalator was turned off (Yes or No).'
    });
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const defaultCloseDate = getWIBDate(now);
  const defaultCloseTime = getWIBTime(now);

  const finalCloseDate = close_date || defaultCloseDate;
  const finalCloseTime = close_time || defaultCloseTime;
  const finalClosedBy = (closed_by && closed_by.trim()) ? closed_by.trim() : (req.user?.name || reporter_name.trim());
  const finalComponent = component || 'N/A';
  const finalErrorCode = Array.isArray(error_code) ? error_code.filter(Boolean).join(', ') : (error_code || null);
  const timestampStr = `${finalCloseDate} ${finalCloseTime}:00`;

  const userId = req.user?.id || 1;
  const userName = req.user?.name || 'Sistem';
  const userRole = req.user?.role || 'Teknisi';

  // Admin / Coordinator direct close is auto-approved; Coordinator chooses category manually later
  const shouldAutoApprove = isDirectClose && isAdminOrCoordinator(userRole);
  const initialApprovalStatus = shouldAutoApprove ? 'Approved' : 'Pending Approval';
  const initialApprovedBy = shouldAutoApprove ? userName : null;
  const initialApprovedAt = shouldAutoApprove ? nowIso : null;
  const initialCoordinatorCategory = null;
  const initialCategorizedBy = null;
  const initialCategorizedAt = null;

  try {
    const result = await transaction(async () => {
      // Insert ticket
      const insertResult = await execute(`
        INSERT INTO tickets (
          ticket_number, problem_date, problem_time, unit_type, vendor_id, unit_id,
          problem_type_id, breakdown_type_id, problem_detail_text, additional_finding,
          reporter_name, status,
          progress, error_code, component, closed_by, close_date, close_time, closed_by_user_id, closed_at,
          finding_category, is_entrapment, entrapment_passenger_count, entrapment_duration, is_escalator_shutdown, last_pm_date,
          approval_status, approved_by, approved_at,
          coordinator_category, categorized_by, categorized_at,
          created_by_user_id, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?
        );
      `, [
        ticket_number.trim(),
        problem_date,
        problem_time,
        unit_type,
        parseInt(vendor_id, 10),
        parseInt(unit_id, 10),
        resolvedProblemTypeId,
        breakdown_type_id ? parseInt(breakdown_type_id, 10) : null,
        detailSummary,
        additional_finding ? additional_finding.trim() : null,
        reporter_name.trim(),
        initialStatus,
        // Closure fields if direct close
        isDirectClose ? trimmedProgress : null,
        isDirectClose ? finalErrorCode : null,
        isDirectClose ? finalComponent : null,
        isDirectClose ? finalClosedBy : null,
        isDirectClose ? finalCloseDate : null,
        isDirectClose ? finalCloseTime : null,
        isDirectClose ? userId : null,
        isDirectClose ? timestampStr : null,
        finalFindingCategory,
        is_entrapment ? 1 : 0,
        entrapment_passenger_count ? parseInt(entrapment_passenger_count, 10) : null,
        entrapment_duration ? entrapment_duration.trim() : null,
        resolvedEscalatorShutdown,
        last_pm_date ? last_pm_date.trim() : null,
        initialApprovalStatus,
        initialApprovedBy,
        initialApprovedAt,
        initialCoordinatorCategory,
        initialCategorizedBy,
        initialCategorizedAt,
        userId,
        nowIso,
        nowIso
      ]);

      let newTicketId = insertResult.lastInsertRowid;
      if (!newTicketId || newTicketId <= 0) {
        const row = await queryOne<{ id: number }>('SELECT id FROM tickets WHERE ticket_number = ?;', [ticket_number.trim()]);
        if (row) newTicketId = row.id;
      }

      // Insert multi-problem details into relation
      if (detailsArray.length > 0) {
        for (const item of detailsArray) {
          await execute(`INSERT INTO ticket_problem_details (ticket_id, detail_text) VALUES (?, ?) ON CONFLICT DO NOTHING;`, [newTicketId, item]);
        }
      } else {
        await execute(`INSERT INTO ticket_problem_details (ticket_id, detail_text) VALUES (?, ?) ON CONFLICT DO NOTHING;`, [newTicketId, detailSummary]);
      }

      if (isDirectClose) {
        // Record closure history
        await execute(`
          INSERT INTO ticket_closure_histories (
            ticket_id, progress, error_code, component, closed_by, close_date, close_time, closed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
        `, [
          newTicketId,
          progress.trim(),
          finalErrorCode,
          finalComponent,
          finalClosedBy,
          finalCloseDate,
          finalCloseTime,
          timestampStr
        ]);

        // Status history: created & closed immediately
        await execute(`
          INSERT INTO status_histories (ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at)
          VALUES (?, 'NEW', 'CLOSE', ?, ?, ?, ?);
        `, [
          newTicketId,
          userName,
          userId,
          `Temuan dicatat dan langsung diselesaikan oleh ${finalClosedBy}. Komponen: ${finalComponent}. Error: ${finalErrorCode || 'None'}. Approval: ${initialApprovalStatus}`,
          nowIso
        ]);

        // Audit log
        await execute(`
          INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
          VALUES (?, ?, ?, 'TICKET_CREATE_AND_CLOSE', 'TICKET', ?, ?, ?, ?);
        `, [
          userId, userName, userRole,
          newTicketId.toString(),
          `Membuat dan langsung menutup tiket No. ${ticket_number.trim()} (Closed by: ${finalClosedBy}, Approval: ${initialApprovalStatus})`,
          req.ip || '127.0.0.1',
          nowIso
        ]);

        if (shouldAutoApprove) {
          await syncTicketToPartReplacement(newTicketId);
        }
      } else {
        // Status history for OPEN
        await execute(`
          INSERT INTO status_histories (ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at)
          VALUES (?, 'NEW', 'OPEN', ?, ?, 'Laporan temuan baru dicatat, status awal OPEN', ?);
        `, [newTicketId, userName, userId, nowIso]);

        // Audit log
        await execute(`
          INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
          VALUES (?, ?, ?, 'TICKET_CREATE', 'TICKET', ?, ?, ?, ?);
        `, [
          userId, userName, userRole,
          newTicketId.toString(),
          `Membuat tiket baru No. ${ticket_number.trim()} (Unit: ${unit_id}, Temuan: ${finalFindingCategory})`,
          req.ip || '127.0.0.1',
          nowIso
        ]);
      }

      return newTicketId;
    });

    res.status(201).json({
      success: true,
      message: isDirectClose
        ? `Tiket ${ticket_number} berhasil dibuat dan langsung ditutup (CLOSE).`
        : `Tiket ${ticket_number} berhasil dibuat dengan status OPEN.`,
      ticket_id: result
    });
  } catch (error: any) {
    if (error.message && (error.message.includes('tickets_pkey') || error.message.includes('status_histories_pkey'))) {
      try {
        await execute("SELECT setval(pg_get_serial_sequence('tickets', 'id'), COALESCE((SELECT MAX(id) FROM tickets), 1));");
        await execute("SELECT setval(pg_get_serial_sequence('status_histories', 'id'), COALESCE((SELECT MAX(id) FROM status_histories), 1));");
      } catch (seqErr) {
        // ignore
      }
      res.status(500).json({ success: false, message: 'Urutan ID database baru saja disinkronkan. Silakan klik Submit sekali lagi.' });
      return;
    }
    if (error.message && (error.message.includes('ticket_number') || (error.message.includes('unique') && !error.message.includes('_pkey')))) {
      res.status(409).json({ success: false, message: 'Nomor tiket sudah terdaftar. Silakan masukkan nomor tiket yang berbeda.' });
      return;
    }
    console.error('Failed to create ticket:', error);
    res.status(500).json({ success: false, message: 'Gagal membuat tiket problem: ' + (error?.message || error) });
  }
});

// POST Close ticket (on the SAME record!)
router.post('/:id/close', requireAuth, async (req: Request, res: Response) => {
  // Vendor role is strictly monitoring only: cannot close tickets
  if (req.user?.role === 'Vendor') {
    res.status(403).json({ success: false, message: 'Akses ditolak. Role Vendor hanya memiliki hak akses monitoring dan tidak dapat menutup atau menyelesaikan tiket.' });
    return;
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const {
    progress,
    error_code,
    component,
    closed_by,
    close_date,
    close_time
  } = req.body;

  // Validation
  if (!progress || !progress.trim()) {
    res.status(400).json({ success: false, message: 'Progress pekerjaan wajib diisi saat melakukan CLOSE.' });
    return;
  }

  const ticket = await queryOne<{ id: number; ticket_number: string; status: string }>(
    'SELECT id, ticket_number, status FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  if (ticket.status === 'CLOSE') {
    res.status(400).json({ success: false, message: 'Tiket ini sudah berstatus CLOSE.' });
    return;
  }

  const now = new Date();
  const defaultDate = getWIBDate(now);
  const defaultTime = getWIBTime(now);

  const finalCloseDate = close_date || defaultDate;
  const finalCloseTime = close_time || defaultTime;
  const finalClosedBy = (closed_by && closed_by.trim()) ? closed_by.trim() : (req.user?.name || 'Teknisi');
  const finalComponent = component || 'N/A';
  const finalErrorCode = Array.isArray(error_code) ? error_code.filter(Boolean).join(', ') : (error_code || null);
  const timestampStr = `${finalCloseDate} ${finalCloseTime}:00`;
  const userId = req.user?.id || 1;
  const userName = req.user?.name || 'Teknisi';
  const userRole = req.user?.role || 'Teknisi';

  const nowIso = now.toISOString();
  const autoApproveOnClose = isAdminOrCoordinator(userRole);
  const newApprovalStatus = autoApproveOnClose ? 'Approved' : 'Pending Approval';
  const approvedByVal = autoApproveOnClose ? userName : null;
  const approvedAtVal = autoApproveOnClose ? nowIso : null;

  try {
    await transaction(async () => {
      // 1. Update the SAME ticket record
      await execute(`
        UPDATE tickets SET
          status = 'CLOSE',
          progress = ?,
          error_code = ?,
          component = ?,
          closed_by = ?,
          close_date = ?,
          close_time = ?,
          closed_by_user_id = ?,
          closed_at = ?,
          approval_status = ?,
          approved_by = ?,
          approved_at = ?,
          rejection_reason = NULL,
          rejected_by = NULL,
          rejected_at = NULL,
          updated_at = ?
        WHERE id = ?;
      `, [
        progress.trim(),
        finalErrorCode,
        finalComponent,
        finalClosedBy,
        finalCloseDate,
        finalCloseTime,
        userId,
        timestampStr,
        newApprovalStatus,
        approvedByVal,
        approvedAtVal,
        nowIso,
        id
      ]);

      // 2. Save into ticket_closure_histories (preserves multi-close / reopen records)
      await execute(`
        INSERT INTO ticket_closure_histories (
          ticket_id, progress, error_code, component, closed_by, close_date, close_time, closed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
      `, [
        id,
        progress.trim(),
        finalErrorCode,
        finalComponent,
        finalClosedBy,
        finalCloseDate,
        finalCloseTime,
        timestampStr
      ]);

      // Get previous status from latest history or ticket
      const latestHistory = await queryOne<{ to_status: string }>(
        'SELECT to_status FROM status_histories WHERE ticket_id = ? ORDER BY id DESC LIMIT 1;',
        [id]
      );
      const fromStatus = (latestHistory?.to_status === 'REJECT') ? 'REJECT' : 'OPEN';

      // 3. Save into status_histories
      await execute(`
        INSERT INTO status_histories (
          ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
        ) VALUES (?, ?, 'CLOSE', ?, ?, ?, ?);
      `, [
        id,
        fromStatus,
        userName,
        userId,
        `Pekerjaan diselesaikan oleh ${finalClosedBy}. Komponen: ${finalComponent}. Error: ${finalErrorCode || 'None'}. Approval: ${newApprovalStatus}`,
        nowIso
      ]);

      // 4. Audit Log
      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'TICKET_CLOSE', 'TICKET', ?, ?, ?, ?);
      `, [
        userId,
        userName,
        userRole,
        id.toString(),
        `Menutup tiket No. ${ticket.ticket_number} (Closed by: ${finalClosedBy}, Approval: ${newApprovalStatus})`,
        req.ip || '127.0.0.1',
        nowIso
      ]);

      // 5. Sync part replacements if approved
      if (autoApproveOnClose) {
        await syncTicketToPartReplacement(id);
      }
    });

    res.json({
      success: true,
      message: autoApproveOnClose
        ? `Tiket ${ticket.ticket_number} berhasil di-CLOSE dan Approved.`
        : `Tiket ${ticket.ticket_number} berhasil di-CLOSE dan menunggu approval Admin.`
    });
  } catch (error: any) {
    if (error.message && (error.message.includes('status_histories_pkey') || error.message.includes('ticket_closure_histories_pkey'))) {
      try {
        await execute("SELECT setval(pg_get_serial_sequence('status_histories', 'id'), COALESCE((SELECT MAX(id) FROM status_histories), 1));");
        await execute("SELECT setval(pg_get_serial_sequence('ticket_closure_histories', 'id'), COALESCE((SELECT MAX(id) FROM ticket_closure_histories), 1));");
      } catch (e) {}
      res.status(500).json({ success: false, message: 'Urutan ID riwayat status baru saja disinkronkan. Silakan klik Close Ticket sekali lagi.' });
      return;
    }
    console.error('Failed to close ticket:', error);
    res.status(500).json({ success: false, message: error?.message || 'Gagal menutup tiket. Terjadi kesalahan internal.' });
  }
});

// POST Approve ticket (Admin / Coordinator)
router.post('/:id/approve', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const ticket = await queryOne<{
    id: number;
    ticket_number: string;
    status: string;
    progress: string | null;
    coordinator_category: string | null;
    categorized_by: string | null;
    categorized_at: string | null;
  }>(
    'SELECT id, ticket_number, status, progress, coordinator_category, categorized_by, categorized_at FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  if (ticket.status !== 'CLOSE') {
    res.status(400).json({ success: false, message: 'Hanya laporan tiket berstatus CLOSE yang dapat di-approve.' });
    return;
  }

  const now = new Date().toISOString();
  const userName = req.user?.name || 'Admin';

  try {
    await transaction(async () => {
      await execute(`
        UPDATE tickets SET
          approval_status = 'Approved',
          approved_by = ?,
          approved_at = ?,
          rejection_reason = NULL,
          rejected_by = NULL,
          rejected_at = NULL,
          updated_at = ?
        WHERE id = ?;
      `, [
        userName,
        now,
        now,
        id
      ]);

      await execute(`
        INSERT INTO status_histories (
          ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
        ) VALUES (?, 'CLOSE', 'APPROVED', ?, ?, ?, ?);
      `, [
        id,
        userName,
        req.user!.id,
        `Laporan disetujui (Approved) oleh ${userName}`,
        now
      ]);

      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'TICKET_APPROVE', 'TICKET', ?, ?, ?, ?);
      `, [req.user!.id, userName, req.user!.role, id.toString(), `Approve laporan tiket No. ${ticket.ticket_number}`, req.ip || '127.0.0.1', now]);

      await syncTicketToPartReplacement(id);
    });

    res.json({
      success: true,
      message: `Laporan tiket ${ticket.ticket_number} berhasil disetujui (Approved).`,
      data: {
        approval_status: 'Approved',
        approved_by: userName,
        approved_at: now,
        coordinator_category: ticket.coordinator_category,
        categorized_by: ticket.categorized_by,
        categorized_at: ticket.categorized_at
      }
    });
  } catch (error: any) {
    console.error('Failed to approve ticket:', error);
    res.status(500).json({ success: false, message: error?.message || 'Gagal menyetujui laporan tiket.' });
  }
});

// POST Categorize or uncategorize approved ticket (Coordinator only)
router.post('/:id/categorize', requireCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'Invalid ticket ID.' });
    return;
  }

  const rawInput =
    req.body?.coordinator_category !== undefined
      ? req.body.coordinator_category
      : req.body?.category;
  const isClearing =
    rawInput === null || (typeof rawInput === 'string' && rawInput.trim() === '');
  const rawCategory = typeof rawInput === 'string' ? rawInput.trim() : '';

  if (!isClearing && !ALLOWED_COORDINATOR_CATEGORIES.includes(rawCategory as any)) {
    res.status(400).json({
      success: false,
      message: 'Invalid category. Please choose Inconvenience, Breakdown, or Eksternal.'
    });
    return;
  }

  const ticket = await queryOne<{
    id: number;
    ticket_number: string;
    status: string;
    approval_status: string;
    coordinator_category: string | null;
  }>(
    'SELECT id, ticket_number, status, approval_status, coordinator_category FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Ticket not found.' });
    return;
  }

  if (ticket.status !== 'CLOSE' || ticket.approval_status !== 'Approved') {
    res.status(400).json({
      success: false,
      message: 'Report category can only be updated after the ticket is CLOSED and Approved by Admin.'
    });
    return;
  }

  const now = new Date().toISOString();
  const userName = req.user!.name;
  const previousCategory = ticket.coordinator_category;
  const nextCategory = isClearing ? null : rawCategory;

  const noteDetail = isClearing
    ? `Report category (${previousCategory || 'None'}) removed by ${userName} (${req.user!.role})`
    : previousCategory
    ? `Report category changed from ${previousCategory} to ${rawCategory} by ${userName} (${req.user!.role})`
    : `Report category set to ${rawCategory} by ${userName} (${req.user!.role})`;

  try {
    await transaction(async () => {
      if (isClearing) {
        await execute(
          `
          UPDATE tickets SET
            coordinator_category = NULL,
            categorized_by = NULL,
            categorized_at = NULL,
            updated_at = ?
          WHERE id = ?;
        `,
          [now, id]
        );
      } else {
        await execute(
          `
          UPDATE tickets SET
            coordinator_category = ?,
            categorized_by = ?,
            categorized_at = ?,
            updated_at = ?
          WHERE id = ?;
        `,
          [rawCategory, userName, now, now, id]
        );
      }

      await execute(
        `
        INSERT INTO status_histories (
          ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?);
      `,
        [
          id,
          isClearing ? 'CATEGORIZED' : 'APPROVED',
          isClearing ? 'UNCATEGORIZED' : 'CATEGORIZED',
          userName,
          req.user!.id,
          noteDetail,
          now
        ]
      );

      await execute(
        `
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, ?, 'TICKET', ?, ?, ?, ?);
      `,
        [
          req.user!.id,
          userName,
          req.user!.role,
          isClearing ? 'TICKET_UNCATEGORIZE' : 'TICKET_CATEGORIZE',
          id.toString(),
          isClearing
            ? `Removed report category for ticket ${ticket.ticket_number} (previous: ${previousCategory || 'None'})`
            : `Categorized ticket ${ticket.ticket_number}: ${rawCategory}${previousCategory ? ` (previous: ${previousCategory})` : ''}`,
          req.ip || '127.0.0.1',
          now
        ]
      );
    });

    res.json({
      success: true,
      message: isClearing
        ? `Report category for ${ticket.ticket_number} has been removed.`
        : `Report category for ${ticket.ticket_number} saved as ${rawCategory}.`,
      data: {
        coordinator_category: nextCategory,
        categorized_by: isClearing ? null : userName,
        categorized_at: isClearing ? null : now
      }
    });
  } catch (error) {
    console.error('Failed to categorize ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to update ticket report category.' });
  }
});

// POST Reject ticket / penolakan laporan (Admin / Coordinator)
router.post('/:id/reject', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const { reason, reopen_ticket } = req.body;
  if (!reason || !reason.trim()) {
    res.status(400).json({ success: false, message: 'Alasan penolakan (Reject) wajib diisi.' });
    return;
  }

  const ticket = await queryOne<{ id: number; ticket_number: string; status: string }>(
    'SELECT id, ticket_number, status FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  const now = new Date().toISOString();
  const userName = req.user?.name || 'Admin';
  const shouldReopen = reopen_ticket === true;
  const newStatus = shouldReopen ? 'OPEN' : 'CLOSE';

  try {
    await transaction(async () => {
      await execute(`
        UPDATE tickets SET
          status = ?,
          approval_status = 'Pending Approval',
          rejection_reason = ?,
          rejected_by = ?,
          rejected_at = ?,
          approved_by = NULL,
          approved_at = NULL,
          coordinator_category = NULL,
          categorized_by = NULL,
          categorized_at = NULL,
          updated_at = ?
        WHERE id = ?;
      `, [newStatus, reason.trim(), userName, now, now, id]);

      if (shouldReopen) {
        const latestClosure = await queryOne<{ id: number }>(
          'SELECT id FROM ticket_closure_histories WHERE ticket_id = ? ORDER BY id DESC LIMIT 1;',
          [id]
        );
        if (latestClosure) {
          await execute(`
            UPDATE ticket_closure_histories SET
              reopened_at = ?,
              reopened_by = ?,
              reopened_reason = ?
            WHERE id = ?;
          `, [now, userName, reason.trim(), latestClosure.id]);
        }
      }

      await execute(`
        INSERT INTO status_histories (
          ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
        ) VALUES (?, 'CLOSE', 'REJECT', ?, ?, ?, ?);
      `, [id, userName, req.user!.id, `Laporan ditolak (Reject): ${reason.trim()}${shouldReopen ? ' (Status dikembalikan ke OPEN untuk dikerjakan ulang)' : ' (Menunggu revisi laporan)'}`, now]);

      if (shouldReopen) {
        await execute(`
          INSERT INTO status_histories (
            ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
          ) VALUES (?, 'REJECT', 'OPEN', ?, ?, ?, ?);
        `, [id, userName, req.user!.id, 'Tiket dibuka kembali ke status OPEN untuk penanganan ulang teknisi', now]);
      }

      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'TICKET_REJECT', 'TICKET', ?, ?, ?, ?);
      `, [req.user!.id, userName, req.user!.role, id.toString(), `Reject laporan tiket No. ${ticket.ticket_number}. Alasan: ${reason.trim()}`, req.ip || '127.0.0.1', now]);

      await syncTicketToPartReplacement(id);
    });

    res.json({
      success: true,
      message: `Laporan tiket ${ticket.ticket_number} berhasil di-Reject. ${shouldReopen ? 'Status dikembalikan ke OPEN.' : 'Status tetap CLOSE (Pending Approval).'}`
    });
  } catch (error: any) {
    console.error('Failed to reject ticket:', error);
    res.status(500).json({ success: false, message: error?.message || 'Gagal menolak laporan tiket.' });
  }
});

// POST Reopen ticket (Admin / Coordinator)
router.post('/:id/reopen', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const { reason } = req.body;

  const ticket = await queryOne<{ id: number; ticket_number: string; status: string }>(
    'SELECT id, ticket_number, status FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  if (ticket.status !== 'CLOSE') {
    res.status(400).json({ success: false, message: 'Hanya tiket berstatus CLOSE yang dapat di-REOPEN.' });
    return;
  }

  const now = new Date().toISOString();

  try {
    await transaction(async () => {
      // 1. Mark latest closure record with reopen metadata
      const latestClosure = await queryOne<{ id: number }>(
        'SELECT id FROM ticket_closure_histories WHERE ticket_id = ? ORDER BY id DESC LIMIT 1;',
        [id]
      );
      if (latestClosure) {
        await execute(`
          UPDATE ticket_closure_histories SET
            reopened_at = ?,
            reopened_by = ?,
            reopened_reason = ?
          WHERE id = ?;
        `, [now, req.user!.name, reason || 'Re-opened by Admin', latestClosure.id]);
      }

      // 2. Update status of the SAME ticket to OPEN and clear prior categorization
      await execute(`
        UPDATE tickets SET
          status = 'OPEN',
          coordinator_category = NULL,
          categorized_by = NULL,
          categorized_at = NULL,
          updated_at = ?
        WHERE id = ?;
      `, [now, id]);

      const latestHistory = await queryOne<{ to_status: string }>(
        'SELECT to_status FROM status_histories WHERE ticket_id = ? ORDER BY id DESC LIMIT 1;',
        [id]
      );
      const reopenFromStatus = latestHistory?.to_status || 'CLOSE';

      // 3. Status history
      await execute(`
        INSERT INTO status_histories (
          ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at
        ) VALUES (?, ?, 'OPEN', ?, ?, ?, ?);
      `, [
        id,
        reopenFromStatus,
        req.user!.name,
        req.user!.id,
        reason ? `RE-OPEN oleh Admin: ${reason}` : 'Tiket di-REOPEN oleh Admin untuk penanganan lanjutan',
        now
      ]);

      // 4. Audit log
      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'TICKET_REOPEN', 'TICKET', ?, ?, ?, ?);
      `, [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        id.toString(),
        `RE-OPEN tiket No. ${ticket.ticket_number}. Alasan: ${reason || '-'}`,
        req.ip || '127.0.0.1',
        now
      ]);

      await syncTicketToPartReplacement(id);
    });

    res.json({
      success: true,
      message: `Tiket ${ticket.ticket_number} berhasil di-REOPEN menjadi status OPEN.`
    });
  } catch (error) {
    console.error('Failed to reopen ticket:', error);
    res.status(500).json({ success: false, message: 'Gagal membuka kembali tiket.' });
  }
});

// PATCH edit ticket details
router.patch('/:id', requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'ID tiket tidak valid.' });
    return;
  }

  const ticket = await queryOne<{
    id: number;
    ticket_number: string;
    status: string;
    approval_status: string;
    progress: string | null;
    coordinator_category: string | null;
  }>(
    'SELECT id, ticket_number, status, approval_status, progress, coordinator_category FROM tickets WHERE id = ?;',
    [id]
  );

  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  // Permission check: Vendor is monitoring only and cannot edit tickets
  if (req.user!.role === 'Vendor') {
    res.status(403).json({ success: false, message: 'Role Vendor hanya memiliki izin monitoring dan tidak dapat mengubah tiket.' });
    return;
  }

  // Permission check: Teknisi cannot edit CLOSED tickets
  if (ticket.status === 'CLOSE' && !isAdminOrCoordinator(req.user!.role)) {
    res.status(403).json({ success: false, message: 'Teknisi tidak diizinkan mengubah tiket yang sudah berstatus CLOSE.' });
    return;
  }

  const {
    problem_date,
    problem_time,
    problem_detail_text,
    additional_finding,
    reporter_name,
    last_pm_date,
    is_escalator_shutdown,
    progress,
    error_code,
    component,
    closed_by,
    close_date,
    close_time
  } = req.body;

  const now = new Date().toISOString();

  try {
    await transaction(async () => {
      const updates: string[] = ['updated_at = ?'];
      const params: any[] = [now];

      if (problem_date !== undefined) { updates.push('problem_date = ?'); params.push(problem_date); }
      if (problem_time !== undefined) { updates.push('problem_time = ?'); params.push(problem_time); }
      if (problem_detail_text !== undefined) { updates.push('problem_detail_text = ?, finding_category = ?'); params.push(problem_detail_text, problem_detail_text); }
      if (additional_finding !== undefined) { updates.push('additional_finding = ?'); params.push(additional_finding); }
      if (reporter_name !== undefined) { updates.push('reporter_name = ?'); params.push(reporter_name); }
      if (last_pm_date !== undefined) { updates.push('last_pm_date = ?'); params.push(last_pm_date); }
      if (is_escalator_shutdown !== undefined) {
        updates.push('is_escalator_shutdown = ?');
        params.push(parseEscalatorShutdownFlag(is_escalator_shutdown));
      }

      // If Admin or Coordinator is editing close data
      if (isAdminOrCoordinator(req.user!.role)) {
        if (progress !== undefined) { updates.push('progress = ?'); params.push(progress); }
        if (error_code !== undefined) { updates.push('error_code = ?'); params.push(error_code); }
        if (component !== undefined) { updates.push('component = ?'); params.push(component); }
        if (closed_by !== undefined) { updates.push('closed_by = ?'); params.push(closed_by); }
        if (close_date !== undefined) { updates.push('close_date = ?'); params.push(close_date); }
        if (close_time !== undefined) { updates.push('close_time = ?'); params.push(close_time); }
      }

      params.push(id);
      await execute(`UPDATE tickets SET ${updates.join(', ')} WHERE id = ?;`, params);

      // Audit log
      await execute(`
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'TICKET_EDIT', 'TICKET', ?, ?, ?, ?);
      `, [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        id.toString(),
        `Mengubah data tiket No. ${ticket.ticket_number}`,
        req.ip || '127.0.0.1',
        now
      ]);

      await syncTicketToPartReplacement(id);
    });

    res.json({
      success: true,
      message: `Tiket ${ticket.ticket_number} berhasil diperbarui.`
    });
  } catch (error) {
    console.error('Failed to update ticket:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui tiket.' });
  }
});

// DELETE ticket (Admin / Coordinator)
router.delete('/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const ticket = await queryOne<{ id: number; ticket_number: string }>('SELECT id, ticket_number FROM tickets WHERE id = ?;', [id]);
  if (!ticket) {
    res.status(404).json({ success: false, message: 'Tiket tidak ditemukan.' });
    return;
  }

  const now = new Date().toISOString();
  await transaction(async () => {
    await execute('DELETE FROM part_replacements WHERE source_ticket_id = ?;', [id]);
    await execute('DELETE FROM ticket_problem_details WHERE ticket_id = ?;', [id]);
    await execute('DELETE FROM ticket_closure_histories WHERE ticket_id = ?;', [id]);
    await execute('DELETE FROM status_histories WHERE ticket_id = ?;', [id]);
    await execute('DELETE FROM tickets WHERE id = ?;', [id]);

    await execute(`
      INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, ?, ?, 'TICKET_DELETE', 'TICKET', ?, ?, ?, ?);
    `, [req.user!.id, req.user!.name, req.user!.role, id.toString(), `Menghapus tiket No. ${ticket.ticket_number}`, req.ip || '127.0.0.1', now]);
  });

  res.json({ success: true, message: `Tiket ${ticket.ticket_number} berhasil dihapus.` });
});

export default router;
