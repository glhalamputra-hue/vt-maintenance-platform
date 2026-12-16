import { Router, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { execute, queryAll, queryOne } from '../db.js';
import { requireAuth, verifyToken } from '../middleware/auth.js';

const router = Router();

function sanitizeFormula(value: any): any {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('=') || trimmed.startsWith('+') || trimmed.startsWith('-') || trimmed.startsWith('@')) {
      return `'${value}`;
    }
    return value;
  }
  return value || '';
}

function parseExcelDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!clean || clean === '-') return null;

  // ISO timestamp with timezone -> extract WIB calendar date
  if (clean.includes('T') || clean.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(clean)) {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d).split('-');
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(day)) {
        return new Date(Date.UTC(y, m - 1, day));
      }
    }
  }

  // YYYY-MM-DD (or YYYY-MM-DD HH:mm:ss)
  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    return new Date(Date.UTC(y, m - 1, day));
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const m = parseInt(dmyMatch[2], 10);
    const y = parseInt(dmyMatch[3], 10);
    return new Date(Date.UTC(y, m - 1, day));
  }

  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(parsed).split('-');
    return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
  }

  return null;
}

function parseExcelDateTimeWIB(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!clean || clean === '-') return null;

  // ISO timestamp with timezone -> convert to WIB wall-clock components stored as UTC for Excel serial
  if (clean.includes('T') || clean.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(clean)) {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d).split('-');
      const timeParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(d).split(':');
      return new Date(
        Date.UTC(
          parseInt(dateParts[0], 10),
          parseInt(dateParts[1], 10) - 1,
          parseInt(dateParts[2], 10),
          parseInt(timeParts[0], 10) || 0,
          parseInt(timeParts[1], 10) || 0,
          parseInt(timeParts[2], 10) || 0
        )
      );
    }
  }

  const ymdTime = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (ymdTime) {
    return new Date(
      Date.UTC(
        parseInt(ymdTime[1], 10),
        parseInt(ymdTime[2], 10) - 1,
        parseInt(ymdTime[3], 10),
        parseInt(ymdTime[4] || '0', 10),
        parseInt(ymdTime[5] || '0', 10),
        parseInt(ymdTime[6] || '0', 10)
      )
    );
  }

  return parseExcelDate(clean);
}

function formatVendorName(name?: string | null): string {
  if (!name) return '';
  const trimmed = name.trim();
  const up = trimmed.toUpperCase();
  if (up.includes('APEX')) return 'ApexLift';
  if (up.includes('VERTEX')) return 'Vertex';
  if (up.includes('KINETIX')) return 'Kinetix';
  return trimmed;
}

function getVendorCategory(vendorName?: string | null): 'KINETIX' | 'APEX' | 'VERTEX' | 'OTHER' {
  if (!vendorName) return 'OTHER';
  const up = vendorName.trim().toUpperCase();
  if (up.includes('APEX')) return 'APEX';
  if (up.includes('VERTEX')) return 'VERTEX';
  if (up.includes('KINETIX')) return 'KINETIX';
  return 'OTHER';
}

function isEscalatorUnit(unitType?: string | null): boolean {
  if (!unitType) return false;
  const ut = unitType.toLowerCase();
  return ut.includes('esk') || ut.includes('esc');
}

// Columns for Elevator sheets (Kinetix Elevator, ApexLift, Vertex)
const ELEVATOR_COLUMNS: Partial<ExcelJS.Column>[] = [
  { header: 'No. Tiket', key: 'ticket_number', width: 15 },
  { header: 'Tanggal Kejadian', key: 'problem_date', width: 16 },
  { header: 'Jam Kejadian', key: 'problem_time', width: 14 },
  { header: 'Jenis Unit', key: 'unit_type', width: 14 },
  { header: 'Vendor', key: 'vendor_name', width: 16 },
  { header: 'Kode Unit', key: 'unit_name', width: 15 },
  { header: 'Area Mall', key: 'unit_area', width: 16 },
  { header: 'Last PM', key: 'last_pm_date', width: 16 },
  { header: 'Temuan', key: 'finding_category', width: 28 },
  { header: 'Keterangan Temuan', key: 'additional_finding', width: 30 },
  { header: 'Entrapment', key: 'is_entrapment', width: 14 },
  { header: 'Penumpang Terjebak', key: 'entrapment_passenger_count', width: 18 },
  { header: 'Durasi Terjebak', key: 'entrapment_duration', width: 16 },
  { header: 'Teknisi (Pembuka Tiket)', key: 'reporter_name', width: 24 },
  { header: 'Status Tiket', key: 'status', width: 14 },
  { header: 'Disetujui Oleh', key: 'approved_by', width: 18 },
  { header: 'Kategori Laporan', key: 'coordinator_category', width: 18 },
  { header: 'Progress Pekerjaan', key: 'progress', width: 44 },
  { header: 'Kode Error', key: 'error_code', width: 16 },
  { header: 'Komponen', key: 'component', width: 18 },
  { header: 'Teknisi (Penutup Tiket)', key: 'closed_by', width: 24 },
  { header: 'Tanggal Penyelesaian', key: 'close_date', width: 18 },
  { header: 'Waktu Penyelesaian', key: 'close_time', width: 16 },
  { header: 'Waktu Laporan Dibuat', key: 'created_at', width: 22 },
];

// Columns for Escalator sheets (Kinetix Eskalator: entrapment columns removed as irrelevant)
const ESCALATOR_COLUMNS: Partial<ExcelJS.Column>[] = [
  { header: 'No. Tiket', key: 'ticket_number', width: 15 },
  { header: 'Tanggal Kejadian', key: 'problem_date', width: 16 },
  { header: 'Jam Kejadian', key: 'problem_time', width: 14 },
  { header: 'Jenis Unit', key: 'unit_type', width: 14 },
  { header: 'Vendor', key: 'vendor_name', width: 16 },
  { header: 'Kode Unit', key: 'unit_name', width: 15 },
  { header: 'Area Mall', key: 'unit_area', width: 16 },
  { header: 'Last PM', key: 'last_pm_date', width: 16 },
  { header: 'Temuan', key: 'finding_category', width: 28 },
  { header: 'Keterangan Temuan', key: 'additional_finding', width: 30 },
  { header: 'Escalator Turned Off?', key: 'is_escalator_shutdown', width: 20 },
  { header: 'Teknisi (Pembuka Tiket)', key: 'reporter_name', width: 24 },
  { header: 'Status Tiket', key: 'status', width: 14 },
  { header: 'Disetujui Oleh', key: 'approved_by', width: 18 },
  { header: 'Kategori Laporan', key: 'coordinator_category', width: 18 },
  { header: 'Progress Pekerjaan', key: 'progress', width: 44 },
  { header: 'Kode Error', key: 'error_code', width: 16 },
  { header: 'Komponen', key: 'component', width: 18 },
  { header: 'Teknisi (Penutup Tiket)', key: 'closed_by', width: 24 },
  { header: 'Tanggal Penyelesaian', key: 'close_date', width: 18 },
  { header: 'Waktu Penyelesaian', key: 'close_time', width: 16 },
  { header: 'Waktu Laporan Dibuat', key: 'created_at', width: 22 },
];

function populateWorksheet(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  ticketList: any[],
  isEscalatorSheet: boolean
) {
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const columns = isEscalatorSheet ? ESCALATOR_COLUMNS : ELEVATOR_COLUMNS;
  worksheet.columns = columns;

  // Header style: Navy background (#0F172A), white bold text
  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' }
    };
    cell.font = {
      color: { argb: 'FFFFFFFF' },
      bold: true,
      name: 'Calibri',
      size: 11
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } }
    };
  });

  for (const t of ticketList) {
    const isClosed = t.status === 'CLOSE';
    const findingDisplay = t.finding_category || t.problem_detail_text || 'Temuan Operasional';
    const vendorDisplay = formatVendorName(t.vendor_name);

    const rowData: Record<string, any> = {
      ticket_number: sanitizeFormula(t.ticket_number),
      problem_date: parseExcelDate(t.problem_date),
      problem_time: sanitizeFormula(t.problem_time),
      unit_type: sanitizeFormula(t.unit_type),
      vendor_name: sanitizeFormula(vendorDisplay),
      unit_name: sanitizeFormula(t.unit_name),
      unit_area: sanitizeFormula(t.unit_area || '-'),
      last_pm_date: parseExcelDate(t.last_pm_date),
      finding_category: sanitizeFormula(findingDisplay),
      additional_finding: sanitizeFormula(t.additional_finding || '-'),
      reporter_name: sanitizeFormula(t.reporter_name),
      status: sanitizeFormula(t.status),
      approved_by: isClosed && t.approved_by ? sanitizeFormula(t.approved_by) : '-',
      coordinator_category: isClosed && t.coordinator_category ? sanitizeFormula(t.coordinator_category) : '-',
      progress: isClosed ? sanitizeFormula(t.progress || '-') : '',
      error_code: isClosed ? sanitizeFormula(t.error_code || '-') : '',
      component: isClosed ? sanitizeFormula(t.component || 'N/A') : '',
      closed_by: isClosed ? sanitizeFormula(t.closed_by || '-') : '-',
      close_date: isClosed ? parseExcelDate(t.close_date) : null,
      close_time: isClosed ? sanitizeFormula(t.close_time || '') : '',
      created_at: parseExcelDateTimeWIB(t.created_at),
    };

    if (isEscalatorSheet) {
      const shutdownDisplay =
        t.is_escalator_shutdown === 1
          ? 'Yes'
          : t.is_escalator_shutdown === 0
          ? 'No'
          : '-';
      rowData.is_escalator_shutdown = sanitizeFormula(shutdownDisplay);
    } else {
      const entrapmentDisplay = t.is_entrapment === 1 ? 'Ya' : 'Tidak';
      rowData.is_entrapment = sanitizeFormula(entrapmentDisplay);
      rowData.entrapment_passenger_count = t.is_entrapment === 1 ? sanitizeFormula(t.entrapment_passenger_count ?? 0) : '-';
      rowData.entrapment_duration = t.is_entrapment === 1 ? sanitizeFormula(t.entrapment_duration || '-') : '-';
    }

    const row = worksheet.addRow(rowData);
    row.height = 22;

    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: 'Calibri', size: 11 };
      cell.alignment = { vertical: 'middle' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    // Apply native Excel date number formats for Excel AutoFilter date hierarchy
    for (const dateKey of ['problem_date', 'last_pm_date', 'close_date']) {
      const dCell = row.getCell(dateKey);
      if (dCell && dCell.value instanceof Date) {
        dCell.numFmt = 'dd mmm yyyy';
      }
    }
    const createdCell = row.getCell('created_at');
    if (createdCell && createdCell.value instanceof Date) {
      createdCell.numFmt = 'dd mmm yyyy hh:mm';
    }

    const centerKeys = ['ticket_number', 'problem_date', 'problem_time', 'unit_type', 'unit_name', 'last_pm_date', 'status', 'coordinator_category', 'close_date', 'close_time', 'created_at'];
    if (isEscalatorSheet) {
      centerKeys.push('is_escalator_shutdown');
    } else {
      centerKeys.push('is_entrapment', 'entrapment_passenger_count', 'entrapment_duration');
    }
    for (const key of centerKeys) {
      const cell = row.getCell(key);
      if (cell) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    }

    const ticketNumCell = row.getCell('ticket_number');
    if (ticketNumCell) {
      ticketNumCell.font = { name: 'Calibri', size: 11, bold: true };
    }

    // Status color accent
    const statusCell = row.getCell('status');
    if (statusCell) {
      if (t.status === 'OPEN') {
        statusCell.font = { name: 'Calibri', size: 11, color: { argb: 'FFD97706' }, bold: true };
      } else {
        statusCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF16A34A' }, bold: true };
      }
    }

    // Coordinator category color accent
    if (isClosed && t.coordinator_category) {
      const catCell = row.getCell('coordinator_category');
      if (catCell) {
        const catColor =
          t.coordinator_category === 'Breakdown'
            ? 'FFDC2626'
            : t.coordinator_category === 'Inconvenience'
            ? 'FFD97706'
            : 'FF7C3AED';
        catCell.font = { name: 'Calibri', size: 11, color: { argb: catColor }, bold: true };
      }
    }

    // Escalator shutdown status color accent
    if (isEscalatorSheet && (t.is_escalator_shutdown === 1 || t.is_escalator_shutdown === 0)) {
      const shutdownCell = row.getCell('is_escalator_shutdown');
      if (shutdownCell) {
        shutdownCell.font = {
          name: 'Calibri',
          size: 11,
          color: { argb: t.is_escalator_shutdown === 1 ? 'FFDC2626' : 'FF16A34A' },
          bold: true
        };
      }
    }

    // Entrapment warning color
    if (!isEscalatorSheet && t.is_entrapment === 1) {
      const entrapCell = row.getCell('is_entrapment');
      if (entrapCell) {
        entrapCell.font = { name: 'Calibri', size: 11, color: { argb: 'FFDC2626' }, bold: true };
      }
    }
  }

  // Auto-filter
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length }
  };
}

router.get('/tickets.xlsx', async (req: Request, res: Response) => {
  // Strict authentication check
  let user = req.user;
  if (!user && (req.query.token || req.query.auth_token)) {
    const rawQToken = ((req.query.token || req.query.auth_token) as string).trim();
    const verified = verifyToken(rawQToken);
    if (verified && verified.id) {
      user = (await queryOne<any>('SELECT id, email, name, role, is_active FROM users WHERE id = ? AND is_active = 1;', [verified.id])) || undefined;
    }
  }

  if (!user) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan untuk mengunduh laporan. Silakan login kembali.' });
    return;
  }
  req.user = user;

  try {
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
      vendor
    } = req.query;

    const rawVendor = ((vendor as string) || '').trim().toUpperCase();
    const vendorFilter = (rawVendor === 'KINETIX' || rawVendor === 'VERTEX' || rawVendor === 'APEX')
      ? rawVendor
      : 'ALL';

    const conditions: string[] = [];
    const params: any[] = [];

    // Filter by selected vendor if specific vendor chosen
    if (vendorFilter === 'KINETIX') {
      conditions.push("LOWER(v.name) LIKE '%kinetix%'");
    } else if (vendorFilter === 'VERTEX') {
      conditions.push("LOWER(v.name) LIKE '%vertex%'");
    } else if (vendorFilter === 'APEX') {
      conditions.push("LOWER(v.name) LIKE '%apex%'");
    }

    if (status && (status === 'OPEN' || status === 'CLOSE')) {
      conditions.push('t.status = ?');
      params.push(status);
    }

    if (approval_status && (approval_status === 'Approved' || approval_status === 'Pending Approval')) {
      conditions.push('t.approval_status = ?');
      params.push(approval_status);
    }

    if (vendor_id) {
      conditions.push('t.vendor_id = ?');
      params.push(parseInt(vendor_id as string, 10));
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
        t.progress LIKE ? OR
        t.finding_category LIKE ?
      )`);
      params.push(q, q, q, q, q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT 
        t.*,
        v.name as vendor_name,
        u.name as unit_name,
        u.area as unit_area,
        pt.name as problem_type_name,
        bt.name as breakdown_type_name
      FROM tickets t
      LEFT JOIN vendors v ON t.vendor_id = v.id
      LEFT JOIN units u ON t.unit_id = u.id
      LEFT JOIN problem_types pt ON t.problem_type_id = pt.id
      LEFT JOIN breakdown_types bt ON t.breakdown_type_id = bt.id
      ${whereClause}
      ORDER BY t.id DESC;
    `;

    const tickets = await queryAll(sql, params);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Grand Indonesia Vertical Transit Maintenance System';
    workbook.created = new Date();

    if (vendorFilter === 'ALL') {
      // 4 Sheets: Kinetix (Eskalator), Kinetix (Elevator), ApexLift, Vertex
      const kinetixEscalatorTickets = tickets.filter(
        (t) => getVendorCategory(t.vendor_name) === 'KINETIX' && isEscalatorUnit(t.unit_type)
      );
      const kinetixElevatorTickets = tickets.filter(
        (t) => getVendorCategory(t.vendor_name) === 'KINETIX' && !isEscalatorUnit(t.unit_type)
      );
      const apexTickets = tickets.filter(
        (t) => getVendorCategory(t.vendor_name) === 'APEX'
      );
      const vertexTickets = tickets.filter(
        (t) => getVendorCategory(t.vendor_name) === 'VERTEX'
      );

      // Sheet 1: Kinetix (Eskalator)
      populateWorksheet(workbook, 'Kinetix (Eskalator)', kinetixEscalatorTickets, true);
      // Sheet 2: Kinetix (Elevator)
      populateWorksheet(workbook, 'Kinetix (Elevator)', kinetixElevatorTickets, false);
      // Sheet 3: ApexLift
      populateWorksheet(workbook, 'ApexLift', apexTickets, false);
      // Sheet 4: Vertex
      populateWorksheet(workbook, 'Vertex', vertexTickets, false);
    } else if (vendorFilter === 'KINETIX') {
      // 2 Sheets: Kinetix (Eskalator), Kinetix (Elevator)
      const kinetixEscalatorTickets = tickets.filter((t) => isEscalatorUnit(t.unit_type));
      const kinetixElevatorTickets = tickets.filter((t) => !isEscalatorUnit(t.unit_type));

      populateWorksheet(workbook, 'Kinetix (Eskalator)', kinetixEscalatorTickets, true);
      populateWorksheet(workbook, 'Kinetix (Elevator)', kinetixElevatorTickets, false);
    } else if (vendorFilter === 'APEX') {
      populateWorksheet(workbook, 'ApexLift', tickets, false);
    } else if (vendorFilter === 'VERTEX') {
      populateWorksheet(workbook, 'Vertex', tickets, false);
    }

    // Audit log of export
    execute(`
      INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, ?, ?, 'EXPORT', 'EXPORT', NULL, ?, ?, ?);
    `, [
      req.user!.id, req.user!.name, req.user!.role,
      `Export ${tickets.length} baris tiket ke Excel (.xlsx) [Vendor: ${vendorFilter}]`,
      req.ip || '127.0.0.1',
      new Date().toISOString()
    ]);

    const dateStr = new Date().toISOString().split('T')[0];
    const vendorSuffix = vendorFilter !== 'ALL' ? `_${vendorFilter}` : '_All_Vendors';
    const filename = `Laporan_Maintenance${vendorSuffix}_${dateStr}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('Export Excel error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Gagal menghasilkan file Excel: ' + (err.message || 'Server error') });
    }
  }
});

export default router;
