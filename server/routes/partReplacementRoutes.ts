import { Router, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { execute, queryAll, queryOne, transaction } from '../db.js';
import { requireAdminOrCoordinator, requireAuth, verifyToken } from '../middleware/auth.js';

const router = Router();

const ALLOWED_MANUAL_SOURCES = new Set([
  'Preventive Maintenance',
  'Finding/Corrective Maintenance',
  'Breakdown',
  'Finding',
  'Temuan'
]);

const ALLOWED_ALL_SOURCES = new Set([
  'Call Center',
  'Preventive Maintenance',
  'Finding/Corrective Maintenance',
  'Breakdown',
  'Finding',
  'Temuan'
]);

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function normalizeSourceForStore(source: string): string {
  if (source === 'Temuan' || source === 'Finding' || source === 'Breakdown') {
    return 'Finding/Corrective Maintenance';
  }
  return source;
}

function formatUnitTypeExport(unitType?: string | null): string {
  return unitType === 'Eskalator' ? 'Escalator' : unitType || '';
}

function getWIBDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function sanitizeFormula(value: any): any {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (
      trimmed.startsWith('=') ||
      trimmed.startsWith('+') ||
      trimmed.startsWith('-') ||
      trimmed.startsWith('@')
    ) {
      return `'${value}`;
    }
    return value;
  }
  return value ?? '';
}

function formatDateDisplay(dateStr?: string | null): string {
  if (!dateStr) return '';
  const clean = dateStr.trim();
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const y = match[1];
    const m = parseInt(match[2], 10);
    const d = match[3].padStart(2, '0');
    return `${d}-${MONTHS_EN[m - 1] || match[2]}-${y}`;
  }
  return clean;
}

function parseExcelDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!clean || clean === '-') return null;

  if (clean.includes('T') || clean.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(clean)) {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d).split('-');
      return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
    }
  }

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return new Date(Date.UTC(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10)));
  }

  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return new Date(Date.UTC(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10)));
  }

  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(parsed).split('-');
    return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
  }

  return null;
}

function formatVendorName(name?: string | null): string {
  if (!name) return '';
  const trimmed = name.trim();
  const up = trimmed.toUpperCase();
  if (up.includes('APEX')) return 'APEX';
  if (up.includes('VERTEX')) return 'VERTEX';
  if (up.includes('KINETIX')) return 'KINETIX';
  return trimmed;
}

function getVendorGroupCondition(vendorGroup: string, params: any[]): string | null {
  const vg = vendorGroup.toLowerCase().trim();
  if (vg === 'vertex') {
    params.push('%VERTEX%');
    return 'UPPER(v.name) LIKE ?';
  }
  if (vg === 'apex') {
    params.push('%APEX%');
    return 'UPPER(v.name) LIKE ?';
  }
  if (vg === 'kinetix') {
    params.push('%KINETIX%');
    return 'UPPER(v.name) LIKE ?';
  }
  return null;
}

async function generateReportNumber(dateStr: string): Promise<string> {
  const cleanDate = (dateStr || getWIBDate()).replace(/-/g, '').slice(2, 8);
  const prefix = `PR-${cleanDate}-`;
  const rows = await queryAll<{ report_number: string }>(
    'SELECT report_number FROM part_replacements WHERE report_number LIKE ? ORDER BY id DESC LIMIT 100;',
    [`${prefix}%`]
  );
  let nextSeq = 1;
  for (const row of rows) {
    const parts = row.report_number.split('-');
    if (parts.length >= 3) {
      const seq = parseInt(parts[2], 10);
      if (!isNaN(seq) && seq >= nextSeq) {
        nextSeq = seq + 1;
      }
    }
  }
  return `${prefix}${String(nextSeq).padStart(3, '0')}`;
}

interface NormalizedItem {
  component_name: string;
  quantity: number;
  unit: 'PCS' | 'SET';
}

function validateAndNormalizeItems(rawItems: any): { items: NormalizedItem[]; error?: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], error: 'At least 1 replaced component is required.' };
  }

  const normalized: NormalizedItem[] = [];
  for (const item of rawItems) {
    const name = typeof item?.component_name === 'string' ? item.component_name.trim() : '';
    const qty = parseInt(String(item?.quantity ?? ''), 10);
    const rawUnit = String(item?.unit || 'PCS').trim().toUpperCase();
    const unit: 'PCS' | 'SET' = rawUnit === 'SET' ? 'SET' : 'PCS';

    if (!name) {
      return { items: [], error: 'Component name cannot be empty.' };
    }
    if (isNaN(qty) || qty < 1 || qty > 10000) {
      return { items: [], error: `Quantity for component "${name}" must be at least 1.` };
    }
    normalized.push({ component_name: name, quantity: qty, unit });
  }
  return { items: normalized };
}

async function attachItemsToReports(reports: any[]): Promise<any[]> {
  if (reports.length === 0) return [];
  const ids = reports.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(', ');
  const allItems = await queryAll<{
    id: number;
    replacement_id: number;
    component_name: string;
    quantity: number;
    unit: 'PCS' | 'SET';
  }>(
    `SELECT id, replacement_id, component_name, quantity, unit
     FROM part_replacement_items
     WHERE replacement_id IN (${placeholders})
     ORDER BY id ASC;`,
    ids
  );

  const itemsByReport = new Map<number, any[]>();
  for (const item of allItems) {
    const list = itemsByReport.get(item.replacement_id) || [];
    list.push(item);
    itemsByReport.set(item.replacement_id, list);
  }

  return reports.map((r) => {
    const items = itemsByReport.get(r.id) || [];
    const total_quantity = items.reduce((acc, it) => acc + Number(it.quantity || 0), 0);
    return {
      ...r,
      items,
      total_quantity
    };
  });
}

// ===================== DASHBOARD ANALYTICS =====================
router.get('/dashboard', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      period = 'all',
      start_date,
      end_date,
      unit_type,
      vendor_group
    } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    const todayWIB = getWIBDate(new Date());
    const nowDate = new Date(`${todayWIB}T00:00:00+07:00`);

    if (period === 'today') {
      conditions.push('pr.replacement_date = ?');
      params.push(todayWIB);
    } else if (period === 'week') {
      const d = new Date(nowDate);
      d.setDate(d.getDate() - 6);
      conditions.push('pr.replacement_date >= ?');
      params.push(getWIBDate(d));
    } else if (period === 'month') {
      const d = new Date(nowDate);
      d.setDate(d.getDate() - 29);
      conditions.push('pr.replacement_date >= ?');
      params.push(getWIBDate(d));
    } else if (period === 'this_month') {
      const monthStart = `${todayWIB.slice(0, 7)}-01`;
      conditions.push('pr.replacement_date >= ?');
      params.push(monthStart);
    } else if (period === 'custom') {
      if (start_date) {
        conditions.push('pr.replacement_date >= ?');
        params.push(String(start_date));
      }
      if (end_date) {
        conditions.push('pr.replacement_date <= ?');
        params.push(String(end_date));
      }
    }

    const overallConditions = [...conditions];
    const overallParams = [...params];

    if (unit_type && (unit_type === 'Elevator' || unit_type === 'Eskalator')) {
      conditions.push('pr.unit_type = ?');
      params.push(unit_type);
    }

    if (vendor_group && String(vendor_group).toUpperCase() !== 'ALL') {
      const cond = getVendorGroupCondition(String(vendor_group), params);
      if (cond) conditions.push(cond);
      const overallCond = getVendorGroupCondition(String(vendor_group), overallParams);
      if (overallCond) overallConditions.push(overallCond);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const overallWhereClause = overallConditions.length > 0 ? `WHERE ${overallConditions.join(' AND ')}` : '';
    const unitTypePrefix = conditions.length > 0 ? `${whereClause} AND` : 'WHERE';

    // 1. Report-level KPIs
    const kpiRow = await queryOne<any>(
      `SELECT
         COUNT(*) as total_reports,
         COUNT(*) as approved_reports,
         0 as pending_approval_count,
         0 as rejected_reports,
         SUM(CASE WHEN pr.source_category = 'Call Center' THEN 1 ELSE 0 END) as call_center_reports,
         SUM(CASE WHEN pr.source_category != 'Call Center' THEN 1 ELSE 0 END) as manual_reports,
         COUNT(DISTINCT pr.unit_id) as unique_units
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       ${whereClause};`,
      params
    );

    const qtyRow = await queryOne<any>(
      `SELECT
         COALESCE(SUM(pri.quantity), 0) as total_quantity,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as total_pcs,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as total_set
       FROM part_replacement_items pri
       JOIN part_replacements pr ON pri.replacement_id = pr.id
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       ${whereClause};`,
      params
    );

    // 2. Top Components Replaced
    const topComponentsAll = await queryAll<any>(
      `SELECT
         pri.component_name,
         COUNT(DISTINCT pr.id) as report_count,
         COUNT(*) as occurrences,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacement_items pri
       JOIN part_replacements pr ON pri.replacement_id = pr.id
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       ${whereClause}
       GROUP BY pri.component_name
       ORDER BY total_qty DESC, occurrences DESC, pri.component_name ASC
       LIMIT 12;`,
      params
    );

    const topComponentsElevator = await queryAll<any>(
      `SELECT
         pri.component_name,
         COUNT(DISTINCT pr.id) as report_count,
         COUNT(*) as occurrences,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacement_items pri
       JOIN part_replacements pr ON pri.replacement_id = pr.id
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       ${unitTypePrefix} pr.unit_type = 'Elevator'
       GROUP BY pri.component_name
       ORDER BY total_qty DESC, occurrences DESC, pri.component_name ASC
       LIMIT 10;`,
      params
    );

    const topComponentsEskalator = await queryAll<any>(
      `SELECT
         pri.component_name,
         COUNT(DISTINCT pr.id) as report_count,
         COUNT(*) as occurrences,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacement_items pri
       JOIN part_replacements pr ON pri.replacement_id = pr.id
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       ${unitTypePrefix} pr.unit_type = 'Eskalator'
       GROUP BY pri.component_name
       ORDER BY total_qty DESC, occurrences DESC, pri.component_name ASC
       LIMIT 10;`,
      params
    );

    // 3. Top Units with Part Replacements
    const topUnits = await queryAll<any>(
      `SELECT
         u.id as unit_id,
         u.name as unit_name,
         pr.unit_type,
         v.name as vendor_name,
         u.area as unit_area,
         COUNT(DISTINCT pr.id) as report_count,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacements pr
       JOIN units u ON pr.unit_id = u.id
       JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${whereClause}
       GROUP BY u.id, u.name, pr.unit_type, v.name, u.area
       ORDER BY report_count DESC, total_qty DESC, u.name ASC
       LIMIT 10;`,
      params
    );

    // 3b. Component composition breakdown for Top 5 Units (Top 3 components + Others)
    const top5UnitIds = topUnits.slice(0, 5).map((u) => Number(u.unit_id));
    const unitCompMap = new Map<
      number,
      Array<{ component_name: string; report_count: number; total_qty: number }>
    >();

    if (top5UnitIds.length > 0) {
      const idPlaceholders = top5UnitIds.map(() => '?').join(', ');
      const unitCompWhere =
        conditions.length > 0
          ? `${whereClause} AND pr.unit_id IN (${idPlaceholders})`
          : `WHERE pr.unit_id IN (${idPlaceholders})`;
      const unitCompRows = await queryAll<any>(
        `SELECT
           pr.unit_id,
           pri.component_name,
           COUNT(DISTINCT pr.id) as report_count,
           COALESCE(SUM(pri.quantity), 0) as total_qty
         FROM part_replacement_items pri
         JOIN part_replacements pr ON pri.replacement_id = pr.id
         LEFT JOIN vendors v ON pr.vendor_id = v.id
         ${unitCompWhere}
           AND TRIM(COALESCE(pri.component_name, '')) != ''
           AND UPPER(TRIM(pri.component_name)) != 'N/A'
         GROUP BY pr.unit_id, pri.component_name
         ORDER BY pr.unit_id ASC, report_count DESC, total_qty DESC, pri.component_name ASC;`,
        [...params, ...top5UnitIds]
      );

      for (const row of unitCompRows) {
        const uid = Number(row.unit_id);
        const list = unitCompMap.get(uid) || [];
        list.push({
          component_name: String(row.component_name).trim(),
          report_count: Number(row.report_count || 0),
          total_qty: Number(row.total_qty || 0)
        });
        unitCompMap.set(uid, list);
      }
    }

    // 4. Vendor Summary & Lift vs Eskalator Split
    const vendorRaw = await queryAll<any>(
      `SELECT
         v.name as vendor_name,
         pr.unit_type,
         COUNT(DISTINCT pr.id) as report_count,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacements pr
       JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${whereClause}
       GROUP BY v.name, pr.unit_type;`,
      params
    );

    const vendorMap: Record<string, {
      vendor_group: string;
      reports: number;
      total_qty: number;
      pcs_qty: number;
      set_qty: number;
      elevator_reports: number;
      escalator_reports: number;
    }> = {
      VERTEX: { vendor_group: 'VERTEX', reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, elevator_reports: 0, escalator_reports: 0 },
      APEX: { vendor_group: 'APEX', reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, elevator_reports: 0, escalator_reports: 0 },
      KINETIX: { vendor_group: 'KINETIX', reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, elevator_reports: 0, escalator_reports: 0 }
    };

    const unitTypeSplit = {
      Elevator: { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0 },
      Eskalator: { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0 }
    };

    for (const row of vendorRaw) {
      const grp = formatVendorName(row.vendor_name);
      const reps = Number(row.report_count || 0);
      const qty = Number(row.total_qty || 0);
      const pcs = Number(row.pcs_qty || 0);
      const set = Number(row.set_qty || 0);
      const isEsc = row.unit_type === 'Eskalator';

      if (!vendorMap[grp]) {
        vendorMap[grp] = { vendor_group: grp, reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, elevator_reports: 0, escalator_reports: 0 };
      }
      vendorMap[grp].reports += reps;
      vendorMap[grp].total_qty += qty;
      vendorMap[grp].pcs_qty += pcs;
      vendorMap[grp].set_qty += set;
      if (isEsc) vendorMap[grp].escalator_reports += reps;
      else vendorMap[grp].elevator_reports += reps;

      if (isEsc) {
        unitTypeSplit.Eskalator.reports += reps;
        unitTypeSplit.Eskalator.total_qty += qty;
        unitTypeSplit.Eskalator.pcs_qty += pcs;
        unitTypeSplit.Eskalator.set_qty += set;
      } else {
        unitTypeSplit.Elevator.reports += reps;
        unitTypeSplit.Elevator.total_qty += qty;
        unitTypeSplit.Elevator.pcs_qty += pcs;
        unitTypeSplit.Elevator.set_qty += set;
      }
    }

    // 4b. Overall Distribution across BOTH Elevator & Escalator (ignores unit_type toggle, honors period & vendor_group)
    const overallVendorRaw = await queryAll<any>(
      `SELECT
         v.name as vendor_name,
         pr.unit_type,
         COUNT(DISTINCT pr.id) as report_count,
         COALESCE(SUM(pri.quantity), 0) as total_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'PCS' THEN pri.quantity ELSE 0 END), 0) as pcs_qty,
         COALESCE(SUM(CASE WHEN pri.unit = 'SET' THEN pri.quantity ELSE 0 END), 0) as set_qty
       FROM part_replacements pr
       JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${overallWhereClause}
       GROUP BY v.name, pr.unit_type;`,
      overallParams
    );

    const overallElevator = { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0 };
    const overallEscalator = { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0 };
    const eqVendorMap = new Map<
      string,
      { equipment: 'Elevator' | 'Escalator'; vendor: string; reports: number; pcs_qty: number; set_qty: number }
    >();

    const activeVendorUpper = vendor_group ? String(vendor_group).toUpperCase() : 'ALL';
    const seedPairs: Array<{ equipment: 'Elevator' | 'Escalator'; vendor: string }> = [
      { equipment: 'Elevator', vendor: 'VERTEX' },
      { equipment: 'Elevator', vendor: 'APEX' },
      { equipment: 'Elevator', vendor: 'KINETIX' },
      { equipment: 'Escalator', vendor: 'KINETIX' }
    ];
    for (const pair of seedPairs) {
      if (activeVendorUpper === 'ALL' || activeVendorUpper === pair.vendor) {
        eqVendorMap.set(`${pair.equipment}__${pair.vendor}`, {
          equipment: pair.equipment,
          vendor: pair.vendor,
          reports: 0,
          pcs_qty: 0,
          set_qty: 0
        });
      }
    }

    for (const row of overallVendorRaw) {
      const vendor = formatVendorName(row.vendor_name);
      const isEsc = row.unit_type === 'Eskalator';
      const equipment: 'Elevator' | 'Escalator' = isEsc ? 'Escalator' : 'Elevator';
      const reps = Number(row.report_count || 0);
      const qty = Number(row.total_qty || 0);
      const pcs = Number(row.pcs_qty || 0);
      const set = Number(row.set_qty || 0);

      if (isEsc) {
        overallEscalator.reports += reps;
        overallEscalator.total_qty += qty;
        overallEscalator.pcs_qty += pcs;
        overallEscalator.set_qty += set;
      } else {
        overallElevator.reports += reps;
        overallElevator.total_qty += qty;
        overallElevator.pcs_qty += pcs;
        overallElevator.set_qty += set;
      }

      const key = `${equipment}__${vendor}`;
      const existing = eqVendorMap.get(key) || {
        equipment,
        vendor,
        reports: 0,
        pcs_qty: 0,
        set_qty: 0
      };
      existing.reports += reps;
      existing.pcs_qty += pcs;
      existing.set_qty += set;
      eqVendorMap.set(key, existing);
    }

    const overallTotalReports = overallElevator.reports + overallEscalator.reports;
    const overallTotalPcs = overallElevator.pcs_qty + overallEscalator.pcs_qty;
    const overallTotalSet = overallElevator.set_qty + overallEscalator.set_qty;
    const overallElevPct =
      overallTotalReports > 0 ? Math.round((overallElevator.reports / overallTotalReports) * 1000) / 10 : 0;
    const overallEscPct =
      overallTotalReports > 0 ? Math.round((100 - overallElevPct) * 10) / 10 : 0;

    const overallDistribution = {
      totalReports: overallTotalReports,
      totalPcs: overallTotalPcs,
      totalSet: overallTotalSet,
      Elevator: { ...overallElevator, pct: overallElevPct },
      Eskalator: { ...overallEscalator, pct: overallEscPct },
      rows: Array.from(eqVendorMap.values())
    };

    // 5. Daily Trend (all dates chronologically from earliest to latest)
    const dailyRaw = await queryAll<any>(
      `SELECT
         pr.replacement_date as date_key,
         COUNT(DISTINCT pr.id) as reports,
         COUNT(DISTINCT CASE WHEN pr.source_category = 'Preventive Maintenance' THEN pr.id END) as pm_reports,
         COUNT(DISTINCT CASE WHEN pr.source_category != 'Preventive Maintenance' THEN pr.id END) as corrective_reports,
         COALESCE(SUM(pri.quantity), 0) as total_qty
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${whereClause}
       GROUP BY pr.replacement_date
       ORDER BY date_key ASC;`,
      params
    );

    const distinctYears = new Set(
      dailyRaw
        .map((row) => String(row.date_key || '').slice(0, 4))
        .filter((yr) => /^\d{4}$/.test(yr))
    );
    const includeYearInLabel = distinctYears.size > 1;

    const dailyTrend = dailyRaw.map((row) => {
      const dateStr = String(row.date_key || '');
      const parts = dateStr.split('-');
      const yr = parts[0] || '';
      const monthIdx = parseInt(parts[1] || '1', 10) - 1;
      const day = (parts[2] || '').slice(0, 2).padStart(2, '0');
      const mon = MONTHS_EN[monthIdx] || parts[1] || '';
      const label = includeYearInLabel
        ? `${day} ${mon} ${yr.slice(2)}`.trim()
        : `${day} ${mon}`.trim();
      return {
        date: dateStr,
        label,
        reports: Number(row.reports || 0),
        pm_reports: Number(row.pm_reports || 0),
        corrective_reports: Number(row.corrective_reports || 0),
        total_qty: Number(row.total_qty || 0)
      };
    });

    // 5b. Monthly Trend (aggregated by YYYY-MM chronologically, filling gap months cleanly)
    const MONTHS_FULL_EN = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ];
    const monthlyRaw = await queryAll<any>(
      `SELECT
         SUBSTR(pr.replacement_date, 1, 7) as month_key,
         COUNT(DISTINCT pr.id) as reports,
         COUNT(DISTINCT CASE WHEN pr.source_category = 'Preventive Maintenance' THEN pr.id END) as pm_reports,
         COUNT(DISTINCT CASE WHEN pr.source_category != 'Preventive Maintenance' THEN pr.id END) as corrective_reports,
         COALESCE(SUM(pri.quantity), 0) as total_qty
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${whereClause}
       GROUP BY SUBSTR(pr.replacement_date, 1, 7)
       ORDER BY month_key ASC;`,
      params
    );

    const monthlyMap = new Map<
      string,
      { reports: number; pm_reports: number; corrective_reports: number; total_qty: number }
    >();
    const validMonthKeys: string[] = [];
    for (const row of monthlyRaw) {
      const mKey = String(row.month_key || '').trim();
      if (!/^\d{4}-\d{2}$/.test(mKey)) continue;
      validMonthKeys.push(mKey);
      monthlyMap.set(mKey, {
        reports: Number(row.reports || 0),
        pm_reports: Number(row.pm_reports || 0),
        corrective_reports: Number(row.corrective_reports || 0),
        total_qty: Number(row.total_qty || 0)
      });
    }

    const buildMonthKeysSeries = (keys: string[]): string[] => {
      if (keys.length <= 1) return keys;
      const [startY, startM] = keys[0].split('-').map(Number);
      const [endY, endM] = keys[keys.length - 1].split('-').map(Number);
      const spanMonths = (endY - startY) * 12 + (endM - startM) + 1;
      if (spanMonths <= 0 || spanMonths > 48) return keys;
      const out: string[] = [];
      for (let i = 0; i < spanMonths; i++) {
        const totalM = startY * 12 + (startM - 1) + i;
        const y = Math.floor(totalM / 12);
        const m = (totalM % 12) + 1;
        out.push(`${y}-${String(m).padStart(2, '0')}`);
      }
      return out;
    };

    const fullMonthSeries = buildMonthKeysSeries(validMonthKeys);
    const monthlyTrend = fullMonthSeries.map((mKey) => {
      const [yr, moStr] = mKey.split('-');
      const monthIdx = parseInt(moStr || '1', 10) - 1;
      const shortMon = MONTHS_EN[monthIdx] || moStr;
      const fullMon = MONTHS_FULL_EN[monthIdx] || shortMon;
      const agg = monthlyMap.get(mKey);
      return {
        month: mKey,
        label: `${shortMon} ${yr}`,
        fullLabel: `${fullMon} ${yr}`,
        reports: agg?.reports ?? 0,
        pm_reports: agg?.pm_reports ?? 0,
        corrective_reports: agg?.corrective_reports ?? 0,
        total_qty: agg?.total_qty ?? 0
      };
    });

    // 6. Source Category Distribution (Call Center merged into Finding/Corrective Maintenance)
    const sourceRaw = await queryAll<any>(
      `SELECT
         pr.source_category,
         COUNT(DISTINCT pr.id) as reports,
         COALESCE(SUM(pri.quantity), 0) as total_qty
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       ${whereClause}
       GROUP BY pr.source_category;`,
      params
    );

    const sourceOrder = ['Preventive Maintenance', 'Finding/Corrective Maintenance'];
    const sourceTotals = new Map<string, { reports: number; total_qty: number }>();
    for (const r of sourceRaw) {
      const rawSrc = String(r.source_category || '');
      const key =
        rawSrc === 'Preventive Maintenance'
          ? 'Preventive Maintenance'
          : 'Finding/Corrective Maintenance';
      const prev = sourceTotals.get(key) || { reports: 0, total_qty: 0 };
      prev.reports += Number(r.reports || 0);
      prev.total_qty += Number(r.total_qty || 0);
      sourceTotals.set(key, prev);
    }
    const sourceDistribution = sourceOrder.map((src) => {
      const found = sourceTotals.get(src);
      return {
        source_category: src,
        reports: Number(found?.reports || 0),
        total_qty: Number(found?.total_qty || 0)
      };
    });

    // 7. Recent 8 Part Replacements
    const recentRaw = await queryAll<any>(
      `SELECT
         pr.*,
         v.name as vendor_name,
         u.name as unit_name,
         u.area as unit_area,
         t.ticket_number as source_ticket_number
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN units u ON pr.unit_id = u.id
       LEFT JOIN tickets t ON pr.source_ticket_id = t.id
       ${whereClause}
       ORDER BY pr.replacement_date DESC, pr.id DESC
       LIMIT 8;`,
      params
    );
    const recentReplacements = await attachItemsToReports(recentRaw);

    res.json({
      success: true,
      data: {
        kpis: {
          totalReports: Number(kpiRow?.total_reports || 0),
          approvedReports: Number(kpiRow?.approved_reports || 0),
          pendingApprovalCount: Number(kpiRow?.pending_approval_count || 0),
          rejectedReports: Number(kpiRow?.rejected_reports || 0),
          callCenterReports: Number(kpiRow?.call_center_reports || 0),
          manualReports: Number(kpiRow?.manual_reports || 0),
          uniqueUnits: Number(kpiRow?.unique_units || 0),
          totalQuantity: Number(qtyRow?.total_quantity || 0),
          totalPcs: Number(qtyRow?.total_pcs || 0),
          totalSet: Number(qtyRow?.total_set || 0)
        },
        topComponents: {
          all: topComponentsAll.map((r) => ({
            component_name: r.component_name,
            report_count: Number(r.report_count || 0),
            occurrences: Number(r.occurrences || 0),
            total_qty: Number(r.total_qty || 0),
            pcs_qty: Number(r.pcs_qty || 0),
            set_qty: Number(r.set_qty || 0)
          })),
          Elevator: topComponentsElevator.map((r) => ({
            component_name: r.component_name,
            report_count: Number(r.report_count || 0),
            occurrences: Number(r.occurrences || 0),
            total_qty: Number(r.total_qty || 0),
            pcs_qty: Number(r.pcs_qty || 0),
            set_qty: Number(r.set_qty || 0)
          })),
          Eskalator: topComponentsEskalator.map((r) => ({
            component_name: r.component_name,
            report_count: Number(r.report_count || 0),
            occurrences: Number(r.occurrences || 0),
            total_qty: Number(r.total_qty || 0),
            pcs_qty: Number(r.pcs_qty || 0),
            set_qty: Number(r.set_qty || 0)
          }))
        },
        topUnits: topUnits.map((r) => {
          const uid = Number(r.unit_id);
          const comps = unitCompMap.get(uid) || [];
          const compSum = comps.reduce((acc, c) => acc + c.report_count, 0);
          const profileTotal = compSum > 0 ? compSum : Number(r.report_count || 0);
          const topThree = comps.slice(0, 3);
          const rest = comps.slice(3);
          const othersCount = rest.reduce((acc, c) => acc + c.report_count, 0);

          const segments: Array<{
            name: string;
            count: number;
            pct: number;
            is_others: boolean;
            details?: Array<{ name: string; count: number }>;
          }> = topThree.map((c) => ({
            name: c.component_name,
            count: c.report_count,
            pct: profileTotal > 0 ? Math.round((c.report_count / profileTotal) * 1000) / 10 : 0,
            is_others: false
          }));

          if (othersCount > 0) {
            segments.push({
              name: 'Others',
              count: othersCount,
              pct: profileTotal > 0 ? Math.round((othersCount / profileTotal) * 1000) / 10 : 0,
              is_others: true,
              details: rest.map((c) => ({ name: c.component_name, count: c.report_count }))
            });
          }

          return {
            unit_id: uid,
            unit_name: r.unit_name,
            unit_type: r.unit_type,
            vendor_name: formatVendorName(r.vendor_name),
            unit_area: r.unit_area,
            report_count: Number(r.report_count || 0),
            profile_total_reports: profileTotal,
            total_qty: Number(r.total_qty || 0),
            pcs_qty: Number(r.pcs_qty || 0),
            set_qty: Number(r.set_qty || 0),
            component_segments: segments
          };
        }),
        vendorSummary: Object.values(vendorMap),
        unitTypeSplit,
        overallDistribution,
        dailyTrend,
        monthlyTrend,
        sourceDistribution,
        recentReplacements
      }
    });
  } catch (err: any) {
    console.error('Part dashboard error:', err);
    res.status(500).json({ success: false, message: 'Failed to load part replacement dashboard.' });
  }
});

// ===================== PART SUMMARY ANALYTICS (ESCALATOR & ELEVATOR) =====================
interface PartSummaryReplacementEvent {
  report_id: number;
  report_number: string;
  date: string;
  source_category: string;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
}

interface PartSummaryUnitBreakdown {
  unit_id: number;
  unit_name: string;
  unit_area: string | null;
  vendor_name: string;
  replacement_count: number;
  repeat_count: number;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
  first_replacement: string | null;
  latest_replacement: string | null;
  replacement_events: PartSummaryReplacementEvent[];
}

interface PartSummaryRowData {
  part_name: string;
  is_master: boolean;
  units_replaced: number;
  units_remaining: number;
  total_replacements: number;
  repeat_replacements: number;
  repeat_units_count: number;
  covered_units_pct: number;
  first_replacement: string | null;
  latest_replacement: string | null;
  replacements_last_12m: number;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
  unit_breakdown: PartSummaryUnitBreakdown[];
}

interface PartSummaryUnitTypeSection {
  unit_type: 'Eskalator' | 'Elevator';
  total_fleet_units: number;
  total_parts: number;
  replaced_parts_count: number;
  total_replacements: number;
  total_repeat_replacements: number;
  replacements_last_12m: number;
  max_total_replacements: number;
  max_last_12m: number;
  fleet_units: Array<{ id: number; name: string; area: string | null; vendor_name: string }>;
  parts: PartSummaryRowData[];
}

function formatDateSlashDMY(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    return `${match[3].padStart(2, '0')}/${match[2].padStart(2, '0')}/${match[1]}`;
  }
  return clean;
}

async function buildPartSummaryForUnitType(
  unitType: 'Eskalator' | 'Elevator',
  vendorGroup: string | undefined,
  last12MonthsCutoff: string
): Promise<PartSummaryUnitTypeSection> {
  // 1. Active fleet units for this unit type
  const unitConditions: string[] = ['u.is_active = 1', 'u.unit_type = ?'];
  const unitParams: any[] = [unitType];
  if (vendorGroup && vendorGroup.toUpperCase() !== 'ALL') {
    const cond = getVendorGroupCondition(vendorGroup, unitParams);
    if (cond) unitConditions.push(cond);
  }

  const fleetUnitsRaw = await queryAll<{
    id: number;
    name: string;
    area: string | null;
    vendor_name: string;
  }>(
    `SELECT u.id, u.name, u.area, v.name as vendor_name
     FROM units u
     JOIN vendors v ON u.vendor_id = v.id
     WHERE ${unitConditions.join(' AND ')}
     ORDER BY u.name ASC;`,
    unitParams
  );

  const fleetUnits = fleetUnitsRaw.map((u) => ({
    id: Number(u.id),
    name: u.name,
    area: u.area || null,
    vendor_name: formatVendorName(u.vendor_name)
  }));
  const totalFleetUnits = fleetUnits.length;

  // 2. Active master components for this unit type
  const masterComponents = await queryAll<{ id: number; name: string; sort_order: number }>(
    `SELECT id, name, sort_order
     FROM components
     WHERE is_active = 1 AND unit_type = ? AND UPPER(TRIM(name)) != 'N/A'
     ORDER BY name ASC;`,
    [unitType]
  );

  // 3. Replacement item records for this unit type
  const repConditions: string[] = [
    'pr.unit_type = ?',
    "TRIM(COALESCE(pri.component_name, '')) != ''",
    "UPPER(TRIM(pri.component_name)) != 'N/A'"
  ];
  const repParams: any[] = [unitType];
  if (vendorGroup && vendorGroup.toUpperCase() !== 'ALL') {
    const cond = getVendorGroupCondition(vendorGroup, repParams);
    if (cond) repConditions.push(cond);
  }

  const replacementRows = await queryAll<{
    report_id: number;
    report_number: string | null;
    source_category: string | null;
    replacement_date: string;
    unit_id: number;
    unit_name: string | null;
    unit_area: string | null;
    vendor_name: string | null;
    component_name: string;
    quantity: number;
    unit: string;
  }>(
    `SELECT
       pr.id as report_id,
       pr.report_number,
       pr.source_category,
       pr.replacement_date,
       pr.unit_id,
       u.name as unit_name,
       u.area as unit_area,
       v.name as vendor_name,
       pri.component_name,
       pri.quantity,
       pri.unit
     FROM part_replacement_items pri
     JOIN part_replacements pr ON pri.replacement_id = pr.id
     LEFT JOIN units u ON pr.unit_id = u.id
     LEFT JOIN vendors v ON pr.vendor_id = v.id
     WHERE ${repConditions.join(' AND ')}
     ORDER BY pr.replacement_date ASC, pr.id ASC;`,
    repParams
  );

  interface MutableUnitAgg {
    unit_id: number;
    unit_name: string;
    unit_area: string | null;
    vendor_name: string;
    reportIds: Set<number>;
    eventsByReport: Map<number, PartSummaryReplacementEvent>;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
    first_replacement: string | null;
    latest_replacement: string | null;
  }

  interface MutablePartAgg {
    part_name: string;
    is_master: boolean;
    reportIds: Set<number>;
    last12mReportIds: Set<number>;
    unitMap: Map<number, MutableUnitAgg>;
    first_replacement: string | null;
    latest_replacement: string | null;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
  }

  const partMap = new Map<string, MutablePartAgg>();

  for (const mc of masterComponents) {
    const cleanName = mc.name.trim();
    const key = cleanName.toLowerCase();
    if (!partMap.has(key)) {
      partMap.set(key, {
        part_name: cleanName,
        is_master: true,
        reportIds: new Set<number>(),
        last12mReportIds: new Set<number>(),
        unitMap: new Map<number, MutableUnitAgg>(),
        first_replacement: null,
        latest_replacement: null,
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0
      });
    }
  }

  for (const row of replacementRows) {
    const cleanName = String(row.component_name || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    let agg = partMap.get(key);
    if (!agg) {
      agg = {
        part_name: cleanName,
        is_master: false,
        reportIds: new Set<number>(),
        last12mReportIds: new Set<number>(),
        unitMap: new Map<number, MutableUnitAgg>(),
        first_replacement: null,
        latest_replacement: null,
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0
      };
      partMap.set(key, agg);
    }

    const reportId = Number(row.report_id);
    const unitId = Number(row.unit_id);
    const repDate = String(row.replacement_date || '').trim();
    const qty = Number(row.quantity || 0);
    const itemUnit = String(row.unit || 'PCS').toUpperCase();

    agg.reportIds.add(reportId);
    if (repDate && repDate >= last12MonthsCutoff) {
      agg.last12mReportIds.add(reportId);
    }

    if (repDate) {
      if (!agg.first_replacement || repDate < agg.first_replacement) {
        agg.first_replacement = repDate;
      }
      if (!agg.latest_replacement || repDate > agg.latest_replacement) {
        agg.latest_replacement = repDate;
      }
    }

    agg.total_qty += qty;
    if (itemUnit === 'SET') agg.set_qty += qty;
    else agg.pcs_qty += qty;

    let uAgg = agg.unitMap.get(unitId);
    if (!uAgg) {
      uAgg = {
        unit_id: unitId,
        unit_name: row.unit_name || `Unit #${unitId}`,
        unit_area: row.unit_area || null,
        vendor_name: formatVendorName(row.vendor_name),
        reportIds: new Set<number>(),
        eventsByReport: new Map<number, PartSummaryReplacementEvent>(),
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0,
        first_replacement: null,
        latest_replacement: null
      };
      agg.unitMap.set(unitId, uAgg);
    }

    uAgg.reportIds.add(reportId);
    uAgg.total_qty += qty;
    if (itemUnit === 'SET') uAgg.set_qty += qty;
    else uAgg.pcs_qty += qty;

    let ev = uAgg.eventsByReport.get(reportId);
    if (!ev) {
      ev = {
        report_id: reportId,
        report_number: String(row.report_number || '').trim(),
        date: repDate,
        source_category: String(row.source_category || '').trim(),
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0
      };
      uAgg.eventsByReport.set(reportId, ev);
    }
    ev.total_qty += qty;
    if (itemUnit === 'SET') ev.set_qty += qty;
    else ev.pcs_qty += qty;

    if (repDate) {
      if (!uAgg.first_replacement || repDate < uAgg.first_replacement) {
        uAgg.first_replacement = repDate;
      }
      if (!uAgg.latest_replacement || repDate > uAgg.latest_replacement) {
        uAgg.latest_replacement = repDate;
      }
    }
  }

  let totalReplacementsSum = 0;
  let totalRepeatSum = 0;
  let totalLast12mSum = 0;
  let replacedPartsCount = 0;
  let maxTotalReplacements = 0;
  let maxLast12m = 0;

  const parts: PartSummaryRowData[] = Array.from(partMap.values())
    .map((agg) => {
      const unitBreakdown: PartSummaryUnitBreakdown[] = Array.from(agg.unitMap.values())
        .map((u) => {
          const repCount = u.reportIds.size;
          const replacementEvents = Array.from(u.eventsByReport.values()).sort(
            (a, b) => a.date.localeCompare(b.date) || a.report_id - b.report_id
          );
          return {
            unit_id: u.unit_id,
            unit_name: u.unit_name,
            unit_area: u.unit_area,
            vendor_name: u.vendor_name,
            replacement_count: repCount,
            repeat_count: Math.max(0, repCount - 1),
            total_qty: u.total_qty,
            pcs_qty: u.pcs_qty,
            set_qty: u.set_qty,
            first_replacement: u.first_replacement,
            latest_replacement: u.latest_replacement,
            replacement_events: replacementEvents
          };
        })
        .sort((a, b) => b.replacement_count - a.replacement_count || a.unit_name.localeCompare(b.unit_name));

      const unitsReplaced = unitBreakdown.length;
      const totalReplacements = agg.reportIds.size;
      const repeatReplacements = Math.max(0, totalReplacements - unitsReplaced);
      const repeatUnitsCount = unitBreakdown.filter((u) => u.replacement_count > 1).length;
      const coveredPct =
        totalFleetUnits > 0
          ? Number(Math.min(100, (unitsReplaced / totalFleetUnits) * 100).toFixed(1))
          : 0;
      const last12m = agg.last12mReportIds.size;

      if (totalReplacements > 0) replacedPartsCount += 1;
      totalReplacementsSum += totalReplacements;
      totalRepeatSum += repeatReplacements;
      totalLast12mSum += last12m;
      if (totalReplacements > maxTotalReplacements) maxTotalReplacements = totalReplacements;
      if (last12m > maxLast12m) maxLast12m = last12m;

      return {
        part_name: agg.part_name,
        is_master: agg.is_master,
        units_replaced: unitsReplaced,
        units_remaining: Math.max(0, totalFleetUnits - unitsReplaced),
        total_replacements: totalReplacements,
        repeat_replacements: repeatReplacements,
        repeat_units_count: repeatUnitsCount,
        covered_units_pct: coveredPct,
        first_replacement: agg.first_replacement,
        latest_replacement: agg.latest_replacement,
        replacements_last_12m: last12m,
        total_qty: agg.total_qty,
        pcs_qty: agg.pcs_qty,
        set_qty: agg.set_qty,
        unit_breakdown: unitBreakdown
      };
    })
    .sort((a, b) => a.part_name.localeCompare(b.part_name, undefined, { sensitivity: 'base' }));

  return {
    unit_type: unitType,
    total_fleet_units: totalFleetUnits,
    total_parts: parts.length,
    replaced_parts_count: replacedPartsCount,
    total_replacements: totalReplacementsSum,
    total_repeat_replacements: totalRepeatSum,
    replacements_last_12m: totalLast12mSum,
    max_total_replacements: maxTotalReplacements,
    max_last_12m: maxLast12m,
    fleet_units: fleetUnits,
    parts
  };
}

router.get('/summary', requireAuth, async (req: Request, res: Response) => {
  try {
    const vendorGroup = req.query.vendor_group ? String(req.query.vendor_group) : undefined;
    const todayWIB = getWIBDate(new Date());
    const cutoffObj = new Date(`${todayWIB}T00:00:00+07:00`);
    cutoffObj.setFullYear(cutoffObj.getFullYear() - 1);
    const last12MonthsCutoff = getWIBDate(cutoffObj);

    const [eskalatorSummary, elevatorSummary] = await Promise.all([
      buildPartSummaryForUnitType('Eskalator', vendorGroup, last12MonthsCutoff),
      buildPartSummaryForUnitType('Elevator', vendorGroup, last12MonthsCutoff)
    ]);

    res.json({
      success: true,
      data: {
        generated_at: todayWIB,
        last_12m_cutoff: last12MonthsCutoff,
        Eskalator: eskalatorSummary,
        Elevator: elevatorSummary
      }
    });
  } catch (err: any) {
    console.error('Part summary error:', err);
    res.status(500).json({ success: false, message: 'Failed to load part summary data.' });
  }
});

router.get('/summary/export.xlsx', async (req: Request, res: Response) => {
  let user = req.user;
  if (!user && (req.query.token || req.query.auth_token)) {
    const rawQToken = ((req.query.token || req.query.auth_token) as string).trim();
    const verified = verifyToken(rawQToken);
    if (verified && verified.id) {
      user =
        (await queryOne<any>(
          'SELECT id, email, name, role, is_active FROM users WHERE id = ? AND is_active = 1;',
          [verified.id]
        )) || undefined;
    }
  }

  if (!user) {
    res.status(401).json({ success: false, message: 'Authentication is required to download this report.' });
    return;
  }

  try {
    const vendorGroup = req.query.vendor_group ? String(req.query.vendor_group) : undefined;
    const todayWIB = getWIBDate(new Date());
    const cutoffObj = new Date(`${todayWIB}T00:00:00+07:00`);
    cutoffObj.setFullYear(cutoffObj.getFullYear() - 1);
    const last12MonthsCutoff = getWIBDate(cutoffObj);

    const [eskalatorSummary, elevatorSummary] = await Promise.all([
      buildPartSummaryForUnitType('Eskalator', vendorGroup, last12MonthsCutoff),
      buildPartSummaryForUnitType('Elevator', vendorGroup, last12MonthsCutoff)
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Vertical Transportation Part Replacement Summary';
    workbook.created = new Date();

    const addSummarySheet = (sheetName: string, section: PartSummaryUnitTypeSection, headerColor: string) => {
      const ws = workbook.addWorksheet(sheetName, {
        views: [{ state: 'frozen', ySplit: 1 }]
      });

      ws.columns = [
        { header: 'Part', key: 'part_name', width: 34 },
        { header: 'Units Replacement', key: 'units_replaced', width: 20 },
        { header: 'Total replacements', key: 'total_replacements', width: 20 },
        { header: 'Repeat replacements (same unit)', key: 'repeat_replacements', width: 28 },
        { header: '% of covered units', key: 'covered_units_pct', width: 20 },
        { header: 'First replacement', key: 'first_replacement', width: 18 },
        { header: 'Latest replacement', key: 'latest_replacement', width: 18 },
        { header: 'Replacements in last 12 months', key: 'replacements_last_12m', width: 28 }
      ];

      const hRow = ws.getRow(1);
      hRow.height = 28;
      hRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor } };
        cell.font = { color: { argb: 'FF0F172A' }, bold: true, name: 'Calibri', size: 11 };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF94A3B8' } },
          bottom: { style: 'medium', color: { argb: 'FF64748B' } },
          left: { style: 'thin', color: { argb: 'FF94A3B8' } },
          right: { style: 'thin', color: { argb: 'FF94A3B8' } }
        };
      });

      for (const p of section.parts) {
        const row = ws.addRow({
          part_name: sanitizeFormula(p.part_name),
          units_replaced: p.units_replaced,
          total_replacements: p.total_replacements,
          repeat_replacements: p.repeat_replacements > 0 ? p.repeat_replacements : '-',
          covered_units_pct: `${p.covered_units_pct.toFixed(1)}%`,
          first_replacement: parseExcelDate(p.first_replacement),
          latest_replacement: parseExcelDate(p.latest_replacement),
          replacements_last_12m: p.replacements_last_12m > 0 ? p.replacements_last_12m : '-'
        });
        row.height = 21;
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.font = { name: 'Calibri', size: 11 };
          cell.alignment = {
            vertical: 'middle',
            horizontal: 'center'
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };
        });
        for (const dateKey of ['first_replacement', 'latest_replacement']) {
          const dCell = row.getCell(dateKey);
          if (dCell && dCell.value instanceof Date) {
            dCell.numFmt = 'dd mmm yyyy';
          }
        }
      }

      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: 8 }
      };
    };

    addSummarySheet('Escalator Part Summary', eskalatorSummary, 'FFFDE047');
    addSummarySheet('Elevator Part Summary', elevatorSummary, 'FFFDE047');

    const vendorTag = vendorGroup && vendorGroup.toUpperCase() !== 'ALL' ? `_${vendorGroup.toUpperCase()}` : '';
    const filename = `Part_Summary${vendorTag}_${todayWIB}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('Export part summary error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to export part summary.' });
    }
  }
});

// ===================== UNIT SUMMARY ANALYTICS (ESCALATOR & ELEVATOR) =====================
interface UnitSummaryPartReplacementEvent {
  report_id: number;
  report_number: string;
  date: string;
  source_category: string;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
}

interface UnitSummaryPartBreakdown {
  part_name: string;
  replacement_count: number;
  repeat_count: number;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
  first_replacement: string | null;
  latest_replacement: string | null;
  replacement_events: UnitSummaryPartReplacementEvent[];
}

interface UnitSummaryRowData {
  unit_id: number;
  unit_name: string;
  series: string;
  vendor_name: string;
  unit_area: string | null;
  total_replacements: number;
  part_types_replaced: number;
  repeat_replacements: number;
  repeat_part_types_count: number;
  latest_replacement: string | null;
  replacements_last_12m: number;
  rank: number | null;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
  part_breakdown: UnitSummaryPartBreakdown[];
}

interface UnitSummaryUnitTypeSection {
  unit_type: 'Eskalator' | 'Elevator';
  total_fleet_units: number;
  replaced_units_count: number;
  total_replacements: number;
  total_repeat_replacements: number;
  replacements_last_12m: number;
  max_total_replacements: number;
  max_last_12m: number;
  series_list: string[];
  units: UnitSummaryRowData[];
}

function extractUnitSeries(unitName: string): string {
  const trimmed = String(unitName || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'tidak diketahui') return '-';
  const match = trimmed.match(/^([A-Za-z]{1,4})(?:[\s\d-]|$)/);
  if (match && match[1]) return match[1].toUpperCase();
  return trimmed.slice(0, 2).toUpperCase();
}

function formatDateMediumEN(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const y = match[1];
    const m = parseInt(match[2], 10);
    const d = match[3].padStart(2, '0');
    return `${d} ${MONTHS_EN[m - 1] || match[2]} ${y}`;
  }
  return clean;
}

async function buildUnitSummaryForUnitType(
  unitType: 'Eskalator' | 'Elevator',
  vendorGroup: string | undefined,
  last12MonthsCutoff: string
): Promise<UnitSummaryUnitTypeSection> {
  // 1. Fetch all active units of this unit type
  const unitConditions: string[] = ['u.is_active = 1', 'u.unit_type = ?'];
  const unitParams: any[] = [unitType];
  if (vendorGroup && vendorGroup.toUpperCase() !== 'ALL') {
    const cond = getVendorGroupCondition(vendorGroup, unitParams);
    if (cond) unitConditions.push(cond);
  }

  const fleetUnitsRaw = await queryAll<{
    id: number;
    name: string;
    area: string | null;
    vendor_name: string;
  }>(
    `SELECT u.id, u.name, u.area, v.name as vendor_name
     FROM units u
     JOIN vendors v ON u.vendor_id = v.id
     WHERE ${unitConditions.join(' AND ')}
     ORDER BY u.name ASC;`,
    unitParams
  );

  // 2. Fetch all part replacement items for this unit type
  const repConditions: string[] = [
    'pr.unit_type = ?',
    "TRIM(COALESCE(pri.component_name, '')) != ''",
    "UPPER(TRIM(pri.component_name)) != 'N/A'"
  ];
  const repParams: any[] = [unitType];
  if (vendorGroup && vendorGroup.toUpperCase() !== 'ALL') {
    const cond = getVendorGroupCondition(vendorGroup, repParams);
    if (cond) repConditions.push(cond);
  }

  const replacementRows = await queryAll<{
    report_id: number;
    report_number: string | null;
    source_category: string | null;
    replacement_date: string;
    unit_id: number;
    unit_name: string | null;
    unit_area: string | null;
    vendor_name: string | null;
    component_name: string;
    quantity: number;
    unit: string;
  }>(
    `SELECT
       pr.id as report_id,
       pr.report_number,
       pr.source_category,
       pr.replacement_date,
       pr.unit_id,
       u.name as unit_name,
       u.area as unit_area,
       v.name as vendor_name,
       pri.component_name,
       pri.quantity,
       pri.unit
     FROM part_replacement_items pri
     JOIN part_replacements pr ON pri.replacement_id = pr.id
     LEFT JOIN units u ON pr.unit_id = u.id
     LEFT JOIN vendors v ON pr.vendor_id = v.id
     WHERE ${repConditions.join(' AND ')}
     ORDER BY pr.replacement_date ASC, pr.id ASC;`,
    repParams
  );

  interface MutablePartEntry {
    part_name: string;
    reportIds: Set<number>;
    last12mReportIds: Set<number>;
    eventsByReport: Map<number, UnitSummaryPartReplacementEvent>;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
    first_replacement: string | null;
    latest_replacement: string | null;
  }

  interface MutableUnitAgg {
    unit_id: number;
    unit_name: string;
    series: string;
    vendor_name: string;
    unit_area: string | null;
    partMap: Map<string, MutablePartEntry>;
    latest_replacement: string | null;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
  }

  const unitMap = new Map<number, MutableUnitAgg>();

  for (const u of fleetUnitsRaw) {
    const uid = Number(u.id);
    unitMap.set(uid, {
      unit_id: uid,
      unit_name: u.name,
      series: extractUnitSeries(u.name),
      vendor_name: formatVendorName(u.vendor_name),
      unit_area: u.area || null,
      partMap: new Map<string, MutablePartEntry>(),
      latest_replacement: null,
      total_qty: 0,
      pcs_qty: 0,
      set_qty: 0
    });
  }

  for (const row of replacementRows) {
    const uid = Number(row.unit_id);
    let uAgg = unitMap.get(uid);
    if (!uAgg) {
      const uname = row.unit_name || `Unit #${uid}`;
      uAgg = {
        unit_id: uid,
        unit_name: uname,
        series: extractUnitSeries(uname),
        vendor_name: formatVendorName(row.vendor_name),
        unit_area: row.unit_area || null,
        partMap: new Map<string, MutablePartEntry>(),
        latest_replacement: null,
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0
      };
      unitMap.set(uid, uAgg);
    }

    const cleanPart = String(row.component_name || '').trim();
    if (!cleanPart) continue;
    const partKey = cleanPart.toLowerCase();
    const reportId = Number(row.report_id);
    const repDate = String(row.replacement_date || '').trim();
    const qty = Number(row.quantity || 0);
    const itemUnit = String(row.unit || 'PCS').toUpperCase();

    if (repDate && (!uAgg.latest_replacement || repDate > uAgg.latest_replacement)) {
      uAgg.latest_replacement = repDate;
    }

    uAgg.total_qty += qty;
    if (itemUnit === 'SET') uAgg.set_qty += qty;
    else uAgg.pcs_qty += qty;

    let pAgg = uAgg.partMap.get(partKey);
    if (!pAgg) {
      pAgg = {
        part_name: cleanPart,
        reportIds: new Set<number>(),
        last12mReportIds: new Set<number>(),
        eventsByReport: new Map<number, UnitSummaryPartReplacementEvent>(),
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0,
        first_replacement: null,
        latest_replacement: null
      };
      uAgg.partMap.set(partKey, pAgg);
    }

    pAgg.reportIds.add(reportId);
    if (repDate && repDate >= last12MonthsCutoff) {
      pAgg.last12mReportIds.add(reportId);
    }
    pAgg.total_qty += qty;
    if (itemUnit === 'SET') pAgg.set_qty += qty;
    else pAgg.pcs_qty += qty;

    let ev = pAgg.eventsByReport.get(reportId);
    if (!ev) {
      ev = {
        report_id: reportId,
        report_number: String(row.report_number || '').trim(),
        date: repDate,
        source_category: String(row.source_category || '').trim(),
        total_qty: 0,
        pcs_qty: 0,
        set_qty: 0
      };
      pAgg.eventsByReport.set(reportId, ev);
    }
    ev.total_qty += qty;
    if (itemUnit === 'SET') ev.set_qty += qty;
    else ev.pcs_qty += qty;

    if (repDate) {
      if (!pAgg.first_replacement || repDate < pAgg.first_replacement) {
        pAgg.first_replacement = repDate;
      }
      if (!pAgg.latest_replacement || repDate > pAgg.latest_replacement) {
        pAgg.latest_replacement = repDate;
      }
    }
  }

  let totalReplacementsSum = 0;
  let totalRepeatSum = 0;
  let totalLast12mSum = 0;
  let replacedUnitsCount = 0;
  let maxTotalReplacements = 0;
  let maxLast12m = 0;
  const seriesSet = new Set<string>();

  const rawUnits: UnitSummaryRowData[] = Array.from(unitMap.values()).map((uAgg) => {
    const partBreakdown: UnitSummaryPartBreakdown[] = Array.from(uAgg.partMap.values())
      .map((p) => {
        const repCount = p.reportIds.size;
        const replacementEvents = Array.from(p.eventsByReport.values()).sort(
          (a, b) => a.date.localeCompare(b.date) || a.report_id - b.report_id
        );
        return {
          part_name: p.part_name,
          replacement_count: repCount,
          repeat_count: Math.max(0, repCount - 1),
          total_qty: p.total_qty,
          pcs_qty: p.pcs_qty,
          set_qty: p.set_qty,
          first_replacement: p.first_replacement,
          latest_replacement: p.latest_replacement,
          replacement_events: replacementEvents
        };
      })
      .sort((a, b) => b.replacement_count - a.replacement_count || a.part_name.localeCompare(b.part_name));

    const totalReplacements = partBreakdown.reduce((sum, p) => sum + p.replacement_count, 0);
    const partTypesReplaced = partBreakdown.length;
    const repeatReplacements = Math.max(0, totalReplacements - partTypesReplaced);
    const repeatPartTypesCount = partBreakdown.filter((p) => p.replacement_count > 1).length;
    const last12m = Array.from(uAgg.partMap.values()).reduce(
      (sum, p) => sum + p.last12mReportIds.size,
      0
    );

    if (uAgg.series && uAgg.series !== '-') {
      seriesSet.add(uAgg.series);
    }
    if (totalReplacements > 0) replacedUnitsCount += 1;
    totalReplacementsSum += totalReplacements;
    totalRepeatSum += repeatReplacements;
    totalLast12mSum += last12m;
    if (totalReplacements > maxTotalReplacements) maxTotalReplacements = totalReplacements;
    if (last12m > maxLast12m) maxLast12m = last12m;

    return {
      unit_id: uAgg.unit_id,
      unit_name: uAgg.unit_name,
      series: uAgg.series,
      vendor_name: uAgg.vendor_name,
      unit_area: uAgg.unit_area,
      total_replacements: totalReplacements,
      part_types_replaced: partTypesReplaced,
      repeat_replacements: repeatReplacements,
      repeat_part_types_count: repeatPartTypesCount,
      latest_replacement: uAgg.latest_replacement,
      replacements_last_12m: last12m,
      rank: null,
      total_qty: uAgg.total_qty,
      pcs_qty: uAgg.pcs_qty,
      set_qty: uAgg.set_qty,
      part_breakdown: partBreakdown
    };
  });

  // Sort by total_replacements DESC, then unit_name ASC, and compute standard competition rank (RANK.EQ)
  rawUnits.sort(
    (a, b) =>
      b.total_replacements - a.total_replacements ||
      a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true, sensitivity: 'base' })
  );

  let lastTotal = -1;
  let currentRank = 0;
  for (let i = 0; i < rawUnits.length; i++) {
    const row = rawUnits[i];
    if (row.total_replacements <= 0) {
      row.rank = null;
      continue;
    }
    if (row.total_replacements !== lastTotal) {
      currentRank = i + 1;
      lastTotal = row.total_replacements;
    }
    row.rank = currentRank;
  }

  return {
    unit_type: unitType,
    total_fleet_units: rawUnits.length,
    replaced_units_count: replacedUnitsCount,
    total_replacements: totalReplacementsSum,
    total_repeat_replacements: totalRepeatSum,
    replacements_last_12m: totalLast12mSum,
    max_total_replacements: maxTotalReplacements,
    max_last_12m: maxLast12m,
    series_list: Array.from(seriesSet).sort(),
    units: rawUnits
  };
}

router.get('/units-summary', requireAuth, async (req: Request, res: Response) => {
  try {
    const vendorGroup = req.query.vendor_group ? String(req.query.vendor_group) : undefined;
    const todayWIB = getWIBDate(new Date());
    const cutoffObj = new Date(`${todayWIB}T00:00:00+07:00`);
    cutoffObj.setFullYear(cutoffObj.getFullYear() - 1);
    const last12MonthsCutoff = getWIBDate(cutoffObj);

    const [eskalatorSummary, elevatorSummary] = await Promise.all([
      buildUnitSummaryForUnitType('Eskalator', vendorGroup, last12MonthsCutoff),
      buildUnitSummaryForUnitType('Elevator', vendorGroup, last12MonthsCutoff)
    ]);

    res.json({
      success: true,
      data: {
        generated_at: todayWIB,
        last_12m_cutoff: last12MonthsCutoff,
        Eskalator: eskalatorSummary,
        Elevator: elevatorSummary
      }
    });
  } catch (err: any) {
    console.error('Unit summary error:', err);
    res.status(500).json({ success: false, message: 'Failed to load unit summary data.' });
  }
});

router.get('/units-summary/export.xlsx', async (req: Request, res: Response) => {
  let user = req.user;
  if (!user && (req.query.token || req.query.auth_token)) {
    const rawQToken = ((req.query.token || req.query.auth_token) as string).trim();
    const verified = verifyToken(rawQToken);
    if (verified && verified.id) {
      user =
        (await queryOne<any>(
          'SELECT id, email, name, role, is_active FROM users WHERE id = ? AND is_active = 1;',
          [verified.id]
        )) || undefined;
    }
  }

  if (!user) {
    res.status(401).json({ success: false, message: 'Authentication is required to download this report.' });
    return;
  }

  try {
    const vendorGroup = req.query.vendor_group ? String(req.query.vendor_group) : undefined;
    const todayWIB = getWIBDate(new Date());
    const cutoffObj = new Date(`${todayWIB}T00:00:00+07:00`);
    cutoffObj.setFullYear(cutoffObj.getFullYear() - 1);
    const last12MonthsCutoff = getWIBDate(cutoffObj);

    const [eskalatorSummary, elevatorSummary] = await Promise.all([
      buildUnitSummaryForUnitType('Eskalator', vendorGroup, last12MonthsCutoff),
      buildUnitSummaryForUnitType('Elevator', vendorGroup, last12MonthsCutoff)
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Vertical Transportation Unit Summary';
    workbook.created = new Date();

    const addUnitSheet = (sheetName: string, section: UnitSummaryUnitTypeSection) => {
      const ws = workbook.addWorksheet(sheetName, {
        views: [{ state: 'frozen', ySplit: 1 }]
      });

      ws.columns = [
        { header: 'Unit', key: 'unit_name', width: 18 },
        { header: 'Series', key: 'series', width: 12 },
        { header: 'Total replacements', key: 'total_replacements', width: 20 },
        { header: 'Part types replaced', key: 'part_types_replaced', width: 20 },
        { header: 'Repeat replacements', key: 'repeat_replacements', width: 22 },
        { header: 'Latest replacement', key: 'latest_replacement', width: 20 },
        { header: 'Replacements in last 12 months', key: 'replacements_last_12m', width: 28 },
        { header: 'Rank (by total)', key: 'rank', width: 16 }
      ];

      const hRow = ws.getRow(1);
      hRow.height = 28;
      hRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE047' } };
        cell.font = { color: { argb: 'FF422006' }, bold: true, name: 'Calibri', size: 11 };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCA8A04' } },
          bottom: { style: 'medium', color: { argb: 'FFCA8A04' } },
          left: { style: 'thin', color: { argb: 'FFCA8A04' } },
          right: { style: 'thin', color: { argb: 'FFCA8A04' } }
        };
      });

      for (const u of section.units) {
        const row = ws.addRow({
          unit_name: sanitizeFormula(u.unit_name),
          series: sanitizeFormula(u.series),
          total_replacements: u.total_replacements > 0 ? u.total_replacements : '-',
          part_types_replaced: u.part_types_replaced > 0 ? u.part_types_replaced : '-',
          repeat_replacements: u.repeat_replacements > 0 ? u.repeat_replacements : '-',
          latest_replacement: parseExcelDate(u.latest_replacement),
          replacements_last_12m: u.replacements_last_12m > 0 ? u.replacements_last_12m : '-',
          rank: u.rank !== null ? u.rank : '-'
        });
        row.height = 21;
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.font = { name: 'Calibri', size: 11 };
          cell.alignment = {
            vertical: 'middle',
            horizontal: 'center'
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };
        });
        const latestCell = row.getCell('latest_replacement');
        if (latestCell && latestCell.value instanceof Date) {
          latestCell.numFmt = 'dd mmm yyyy';
        }
      }

      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: 8 }
      };
    };

    addUnitSheet('Escalator Unit Summary', eskalatorSummary);
    addUnitSheet('Elevator Unit Summary', elevatorSummary);

    const vendorTag = vendorGroup && vendorGroup.toUpperCase() !== 'ALL' ? `_${vendorGroup.toUpperCase()}` : '';
    const filename = `Unit_Summary${vendorTag}_${todayWIB}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('Export unit summary error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to export unit summary.' });
    }
  }
});

// ===================== EXPORT EXCEL (.XLSX) =====================
router.get('/export.xlsx', async (req: Request, res: Response) => {
  let user = req.user;
  if (!user && (req.query.token || req.query.auth_token)) {
    const rawQToken = ((req.query.token || req.query.auth_token) as string).trim();
    const verified = verifyToken(rawQToken);
    if (verified && verified.id) {
      user =
        (await queryOne<any>(
          'SELECT id, email, name, role, is_active FROM users WHERE id = ? AND is_active = 1;',
          [verified.id]
        )) || undefined;
    }
  }

  if (!user) {
    res.status(401).json({ success: false, message: 'Authentication is required to download this report.' });
    return;
  }
  req.user = user;

  try {
    const {
      start_date,
      end_date,
      vendor,
      unit_type,
      source_category
    } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    const rawVendor = String(vendor || 'ALL').trim().toUpperCase();
    if (rawVendor === 'KINETIX' || rawVendor === 'VERTEX' || rawVendor === 'APEX') {
      const cond = getVendorGroupCondition(rawVendor, params);
      if (cond) conditions.push(cond);
    }

    if (unit_type && (unit_type === 'Elevator' || unit_type === 'Eskalator')) {
      conditions.push('pr.unit_type = ?');
      params.push(unit_type);
    }

    if (source_category && ALLOWED_ALL_SOURCES.has(String(source_category))) {
      const srcStr = String(source_category);
      if (
        srcStr === 'Finding/Corrective Maintenance' ||
        srcStr === 'Finding' ||
        srcStr === 'Temuan' ||
        srcStr === 'Breakdown'
      ) {
        conditions.push("pr.source_category IN ('Finding/Corrective Maintenance', 'Finding', 'Temuan', 'Breakdown')");
      } else {
        conditions.push('pr.source_category = ?');
        params.push(srcStr);
      }
    }

    if (start_date) {
      conditions.push('pr.replacement_date >= ?');
      params.push(String(start_date));
    }

    if (end_date) {
      conditions.push('pr.replacement_date <= ?');
      params.push(String(end_date));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await queryAll<any>(
      `SELECT
         pr.report_number,
         pr.replacement_date,
         pr.source_category,
         pr.unit_type,
         v.name as vendor_name,
         u.name as unit_name,
         u.area as unit_area,
         pri.component_name,
         pri.quantity,
         pri.unit,
         pr.technician_name,
         pr.work_notes,
         t.ticket_number as source_ticket_number
       FROM part_replacements pr
       JOIN part_replacement_items pri ON pri.replacement_id = pr.id
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN units u ON pr.unit_id = u.id
       LEFT JOIN tickets t ON pr.source_ticket_id = t.id
       ${whereClause}
       ORDER BY pr.replacement_date DESC, pr.id DESC, pri.id ASC;`,
      params
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Vertical Transportation Part Replacement Reporting';
    workbook.created = new Date();

    // Sheet 1: Detailed Part Replacements
    const ws = workbook.addWorksheet('Part Replacements', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    ws.columns = [
      { header: 'Report No.', key: 'report_number', width: 18 },
      { header: 'Replacement Date', key: 'replacement_date', width: 18 },
      { header: 'Report Source', key: 'source_category', width: 22 },
      { header: 'Call Center Ticket No.', key: 'source_ticket_number', width: 20 },
      { header: 'Unit Type', key: 'unit_type', width: 14 },
      { header: 'Vendor', key: 'vendor_name', width: 14 },
      { header: 'Unit', key: 'unit_name', width: 16 },
      { header: 'Area', key: 'unit_area', width: 16 },
      { header: 'Component Name', key: 'component_name', width: 30 },
      { header: 'Qty', key: 'quantity', width: 10 },
      { header: 'Unit (PCS/SET)', key: 'unit', width: 14 },
      { header: 'Technician', key: 'technician_name', width: 20 },
      { header: 'Work Notes', key: 'work_notes', width: 42 }
    ];

    const headerRow = ws.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD97706' }
      };
      cell.font = {
        color: { argb: 'FFFFFFFF' },
        bold: true,
        name: 'Calibri',
        size: 11
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFB45309' } },
        bottom: { style: 'medium', color: { argb: 'FF92400E' } },
        left: { style: 'thin', color: { argb: 'FFB45309' } },
        right: { style: 'thin', color: { argb: 'FFB45309' } }
      };
    });

    const compTotals = new Map<string, { component: string; unit_type: string; pcs: number; set: number; total: number }>();

    for (const r of rows) {
      const displayUnitType = formatUnitTypeExport(r.unit_type);
      const displaySource = normalizeSourceForStore(r.source_category);
      const row = ws.addRow({
        report_number: sanitizeFormula(r.report_number),
        replacement_date: parseExcelDate(r.replacement_date),
        source_category: sanitizeFormula(displaySource),
        source_ticket_number: sanitizeFormula(r.source_ticket_number || '-'),
        unit_type: sanitizeFormula(displayUnitType),
        vendor_name: sanitizeFormula(formatVendorName(r.vendor_name)),
        unit_name: sanitizeFormula(r.unit_name),
        unit_area: sanitizeFormula(r.unit_area || '-'),
        component_name: sanitizeFormula(r.component_name),
        quantity: Number(r.quantity || 0),
        unit: sanitizeFormula(r.unit || 'PCS'),
        technician_name: sanitizeFormula(r.technician_name),
        work_notes: sanitizeFormula(r.work_notes || '-')
      });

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

      const repDateCell = row.getCell('replacement_date');
      if (repDateCell && repDateCell.value instanceof Date) {
        repDateCell.numFmt = 'dd mmm yyyy';
      }

      for (const centerKey of ['report_number', 'replacement_date', 'unit_type', 'vendor_name', 'unit_name', 'quantity', 'unit']) {
        const c = row.getCell(centerKey);
        if (c) c.alignment = { vertical: 'middle', horizontal: 'center' };
      }

      const key = `${r.component_name}__${displayUnitType}`;
      const existing = compTotals.get(key) || {
        component: r.component_name,
        unit_type: displayUnitType,
        pcs: 0,
        set: 0,
        total: 0
      };
      const qtyNum = Number(r.quantity || 0);
      if (r.unit === 'SET') existing.set += qtyNum;
      else existing.pcs += qtyNum;
      existing.total += qtyNum;
      compTotals.set(key, existing);
    }

    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: ws.columns.length }
    };

    // Sheet 2: Component Summary
    const wsSummary = workbook.addWorksheet('Component Summary', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    wsSummary.columns = [
      { header: 'Component Name', key: 'component', width: 32 },
      { header: 'Unit Type', key: 'unit_type', width: 16 },
      { header: 'Total PCS', key: 'pcs', width: 14 },
      { header: 'Total SET', key: 'set', width: 14 },
      { header: 'Total Qty', key: 'total', width: 14 }
    ];
    const sumHeader = wsSummary.getRow(1);
    sumHeader.height = 26;
    sumHeader.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF92400E' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, name: 'Calibri', size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    const sortedSummary = Array.from(compTotals.values()).sort((a, b) => b.total - a.total);
    for (const item of sortedSummary) {
      const sRow = wsSummary.addRow({
        component: sanitizeFormula(item.component),
        unit_type: sanitizeFormula(item.unit_type),
        pcs: item.pcs,
        set: item.set,
        total: item.total
      });
      sRow.height = 21;
      sRow.eachCell((cell) => {
        cell.font = { name: 'Calibri', size: 11 };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    }

    await execute(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, 'PART_EXPORT', 'PART_REPLACEMENT', NULL, ?, ?, ?);`,
      [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        `Exported ${rows.length} part replacement row(s) to Excel (.xlsx) [Vendor: ${rawVendor}]`,
        req.ip || '127.0.0.1',
        new Date().toISOString()
      ]
    );

    const dateStamp = getWIBDate(new Date());
    const vendorSuffix = rawVendor !== 'ALL' ? `_${rawVendor}` : '_All_Vendors';
    const filename = `Part_Replacement_Report${vendorSuffix}_${dateStamp}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('Export part replacements error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to generate part replacement Excel file.' });
    }
  }
});

// ===================== LIST PART REPLACEMENTS =====================
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      search,
      approval_status,
      unit_type,
      vendor_id,
      vendor_group,
      source_category,
      component_name,
      unit_id,
      technician_name,
      start_date,
      end_date,
      page = '1',
      limit = '200'
    } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    if (
      approval_status &&
      ['Approved', 'Pending Approval', 'Rejected'].includes(String(approval_status))
    ) {
      conditions.push('pr.approval_status = ?');
      params.push(String(approval_status));
    }

    if (unit_type && (unit_type === 'Elevator' || unit_type === 'Eskalator')) {
      conditions.push('pr.unit_type = ?');
      params.push(String(unit_type));
    }

    if (vendor_id) {
      const vId = parseInt(String(vendor_id), 10);
      if (!isNaN(vId)) {
        conditions.push('pr.vendor_id = ?');
        params.push(vId);
      }
    }

    if (vendor_group && String(vendor_group).toUpperCase() !== 'ALL') {
      const cond = getVendorGroupCondition(String(vendor_group), params);
      if (cond) conditions.push(cond);
    }

    if (source_category && ALLOWED_ALL_SOURCES.has(String(source_category))) {
      const srcStr = String(source_category);
      if (
        srcStr === 'Finding/Corrective Maintenance' ||
        srcStr === 'Finding' ||
        srcStr === 'Temuan' ||
        srcStr === 'Breakdown'
      ) {
        conditions.push("pr.source_category IN ('Finding/Corrective Maintenance', 'Finding', 'Temuan', 'Breakdown')");
      } else {
        conditions.push('pr.source_category = ?');
        params.push(srcStr);
      }
    }

    if (unit_id) {
      const uId = parseInt(String(unit_id), 10);
      if (!isNaN(uId)) {
        conditions.push('pr.unit_id = ?');
        params.push(uId);
      }
    }

    if (technician_name) {
      conditions.push('pr.technician_name = ?');
      params.push(String(technician_name));
    }

    if (start_date) {
      conditions.push('pr.replacement_date >= ?');
      params.push(String(start_date));
    }

    if (end_date) {
      conditions.push('pr.replacement_date <= ?');
      params.push(String(end_date));
    }

    if (component_name) {
      conditions.push(
        `EXISTS (SELECT 1 FROM part_replacement_items pri WHERE pri.replacement_id = pr.id AND LOWER(pri.component_name) = LOWER(?))`
      );
      params.push(String(component_name).trim());
    }

    if (search) {
      const q = `%${String(search).trim()}%`;
      conditions.push(`(
        pr.report_number ILIKE ? OR
        u.name ILIKE ? OR
        v.name ILIKE ? OR
        pr.technician_name ILIKE ? OR
        COALESCE(pr.work_notes, '') ILIKE ? OR
        EXISTS (SELECT 1 FROM part_replacement_items pri WHERE pri.replacement_id = pr.id AND pri.component_name ILIKE ?)
      )`);
      params.push(q, q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRow = await queryOne<{ total: number | string }>(
      `SELECT COUNT(*) as total
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN units u ON pr.unit_id = u.id
       ${whereClause};`,
      params
    );
    const total = Number(countRow?.total || 0);

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum =
      limit === 'all' ? 1000 : Math.max(1, Math.min(1000, parseInt(String(limit), 10) || 200));
    const offset = (pageNum - 1) * limitNum;

    const rawRows = await queryAll<any>(
      `SELECT
         pr.*,
         v.name as vendor_name,
         u.name as unit_name,
         u.area as unit_area,
         t.ticket_number as source_ticket_number,
         creator.name as created_by_name
       FROM part_replacements pr
       LEFT JOIN vendors v ON pr.vendor_id = v.id
       LEFT JOIN units u ON pr.unit_id = u.id
       LEFT JOIN tickets t ON pr.source_ticket_id = t.id
       LEFT JOIN users creator ON pr.created_by_user_id = creator.id
       ${whereClause}
       ORDER BY pr.replacement_date DESC, pr.id DESC
       LIMIT ${limitNum} OFFSET ${offset};`,
      params
    );

    const data = await attachItemsToReports(rawRows);

    res.json({
      success: true,
      data,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (err: any) {
    console.error('List part replacements error:', err);
    res.status(500).json({ success: false, message: 'Failed to load part replacement reports.' });
  }
});

// ===================== GET SINGLE PART REPLACEMENT =====================
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'Invalid report ID.' });
    return;
  }

  const row = await queryOne<any>(
    `SELECT
       pr.*,
       v.name as vendor_name,
       u.name as unit_name,
       u.area as unit_area,
       t.ticket_number as source_ticket_number,
       creator.name as created_by_name
     FROM part_replacements pr
     LEFT JOIN vendors v ON pr.vendor_id = v.id
     LEFT JOIN units u ON pr.unit_id = u.id
     LEFT JOIN tickets t ON pr.source_ticket_id = t.id
     LEFT JOIN users creator ON pr.created_by_user_id = creator.id
     WHERE pr.id = ?;`,
    [id]
  );

  if (!row) {
    res.status(404).json({ success: false, message: 'Part replacement report not found.' });
    return;
  }

  const [enriched] = await attachItemsToReports([row]);
  res.json({ success: true, data: enriched });
});

// ===================== CREATE MANUAL PART REPLACEMENT =====================
router.post('/', requireAuth, async (req: Request, res: Response) => {
  if (req.user?.role === 'Vendor') {
    res.status(403).json({
      success: false,
      message: 'Access denied. Vendor role has monitoring-only access.'
    });
    return;
  }

  const {
    replacement_date,
    unit_type,
    vendor_id,
    unit_id,
    source_category,
    technician_name,
    work_notes,
    items
  } = req.body;

  if (!replacement_date || !String(replacement_date).trim()) {
    res.status(400).json({ success: false, message: 'Replacement date is required.' });
    return;
  }
  if (!unit_type || !['Elevator', 'Eskalator'].includes(unit_type)) {
    res.status(400).json({ success: false, message: 'Unit type is required (Elevator / Escalator).' });
    return;
  }
  const parsedVendorId = parseInt(String(vendor_id), 10);
  const parsedUnitId = parseInt(String(unit_id), 10);
  if (isNaN(parsedVendorId) || isNaN(parsedUnitId)) {
    res.status(400).json({ success: false, message: 'Vendor and Unit are required.' });
    return;
  }
  if (!source_category || !ALLOWED_MANUAL_SOURCES.has(String(source_category))) {
    res.status(400).json({
      success: false,
      message: 'Invalid source category (choose Preventive Maintenance or Finding/Corrective Maintenance).'
    });
    return;
  }
  if (!technician_name || !String(technician_name).trim()) {
    res.status(400).json({ success: false, message: 'Technician name is required.' });
    return;
  }

  const { items: normalizedItems, error: itemsError } = validateAndNormalizeItems(items);
  if (itemsError) {
    res.status(400).json({ success: false, message: itemsError });
    return;
  }

  // Validate unit belongs to vendor
  const unit = await queryOne<{ id: number; vendor_id: number; name: string }>(
    'SELECT id, vendor_id, name FROM units WHERE id = ?;',
    [parsedUnitId]
  );
  if (!unit || unit.vendor_id !== parsedVendorId) {
    res.status(400).json({
      success: false,
      message: 'Selected unit does not belong to the selected vendor.'
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const reportNumber = await generateReportNumber(String(replacement_date).trim());

  try {
    const newId = await transaction(async () => {
      const insertRes = await execute(
        `INSERT INTO part_replacements (
           report_number, replacement_date, unit_type, vendor_id, unit_id,
           source_category, source_ticket_id, technician_name, work_notes,
           approval_status, approved_by, approved_at, created_by_user_id, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, 'Approved', ?, ?, ?, ?, ?);`,
        [
          reportNumber,
          String(replacement_date).trim(),
          unit_type,
          parsedVendorId,
          parsedUnitId,
          normalizeSourceForStore(String(source_category)),
          String(technician_name).trim(),
          work_notes ? String(work_notes).trim() : null,
          req.user!.name,
          nowIso,
          req.user!.id,
          nowIso,
          nowIso
        ]
      );

      let repId = Number(insertRes.lastInsertRowid);
      if (!repId || repId <= 0) {
        const fetched = await queryOne<{ id: number }>(
          'SELECT id FROM part_replacements WHERE report_number = ?;',
          [reportNumber]
        );
        if (fetched) repId = fetched.id;
      }

      for (const item of normalizedItems) {
        await execute(
          `INSERT INTO part_replacement_items (replacement_id, component_name, quantity, unit)
           VALUES (?, ?, ?, ?);`,
          [repId, item.component_name, item.quantity, item.unit]
        );
      }

      const itemSummary = normalizedItems
        .map((it) => `${it.component_name} (${it.quantity} ${it.unit})`)
        .join(', ');

      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PART_CREATE', 'PART_REPLACEMENT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(repId),
          `Created part replacement report ${reportNumber} for unit ${unit.name}: ${itemSummary}`,
          req.ip || '127.0.0.1',
          nowIso
        ]
      );

      return repId;
    });

    res.status(201).json({
      success: true,
      message: `Part replacement report ${reportNumber} created successfully.`,
      id: newId,
      report_number: reportNumber
    });
  } catch (err: any) {
    console.error('Create part replacement error:', err);
    res.status(500).json({ success: false, message: 'Failed to save part replacement report.' });
  }
});

// ===================== UPDATE MANUAL PART REPLACEMENT =====================
router.patch('/:id', requireAuth, async (req: Request, res: Response) => {
  if (req.user?.role === 'Vendor') {
    res.status(403).json({
      success: false,
      message: 'Access denied. Vendor role has monitoring-only access.'
    });
    return;
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'Invalid report ID.' });
    return;
  }

  const existing = await queryOne<any>('SELECT * FROM part_replacements WHERE id = ?;', [id]);
  if (!existing) {
    res.status(404).json({ success: false, message: 'Part replacement report not found.' });
    return;
  }

  if (existing.source_ticket_id !== null && existing.source_ticket_id !== undefined) {
    res.status(400).json({
      success: false,
      message: 'Reports synced from Call Center can only be edited via the linked Call Center ticket.'
    });
    return;
  }

  const {
    replacement_date,
    unit_type,
    vendor_id,
    unit_id,
    source_category,
    technician_name,
    work_notes,
    items
  } = req.body;

  const finalUnitType = unit_type ?? existing.unit_type;
  const finalVendorId = vendor_id !== undefined ? parseInt(String(vendor_id), 10) : existing.vendor_id;
  const finalUnitId = unit_id !== undefined ? parseInt(String(unit_id), 10) : existing.unit_id;
  const finalDate = replacement_date !== undefined ? String(replacement_date).trim() : existing.replacement_date;
  const finalSource = source_category !== undefined ? normalizeSourceForStore(String(source_category)) : existing.source_category;
  const finalTech = technician_name !== undefined ? String(technician_name).trim() : existing.technician_name;
  const finalNotes = work_notes !== undefined ? (work_notes ? String(work_notes).trim() : null) : existing.work_notes;

  if (!['Elevator', 'Eskalator'].includes(finalUnitType)) {
    res.status(400).json({ success: false, message: 'Invalid unit type.' });
    return;
  }
  if (!ALLOWED_MANUAL_SOURCES.has(finalSource)) {
    res.status(400).json({ success: false, message: 'Invalid source category.' });
    return;
  }
  if (!finalTech) {
    res.status(400).json({ success: false, message: 'Technician name is required.' });
    return;
  }

  const unit = await queryOne<{ id: number; vendor_id: number }>(
    'SELECT id, vendor_id FROM units WHERE id = ?;',
    [finalUnitId]
  );
  if (!unit || unit.vendor_id !== finalVendorId) {
    res.status(400).json({
      success: false,
      message: 'Selected unit does not belong to the selected vendor.'
    });
    return;
  }

  let normalizedItems: NormalizedItem[] | null = null;
  if (items !== undefined) {
    const validated = validateAndNormalizeItems(items);
    if (validated.error) {
      res.status(400).json({ success: false, message: validated.error });
      return;
    }
    normalizedItems = validated.items;
  }

  const nowIso = new Date().toISOString();

  try {
    await transaction(async () => {
      await execute(
        `UPDATE part_replacements SET
           replacement_date = ?,
           unit_type = ?,
           vendor_id = ?,
           unit_id = ?,
           source_category = ?,
           technician_name = ?,
           work_notes = ?,
           approval_status = 'Approved',
           rejection_reason = NULL,
           rejected_by = NULL,
           rejected_at = NULL,
           updated_at = ?
         WHERE id = ?;`,
        [
          finalDate,
          finalUnitType,
          finalVendorId,
          finalUnitId,
          finalSource,
          finalTech,
          finalNotes,
          nowIso,
          id
        ]
      );

      if (normalizedItems) {
        await execute('DELETE FROM part_replacement_items WHERE replacement_id = ?;', [id]);
        for (const item of normalizedItems) {
          await execute(
            `INSERT INTO part_replacement_items (replacement_id, component_name, quantity, unit)
             VALUES (?, ?, ?, ?);`,
            [id, item.component_name, item.quantity, item.unit]
          );
        }
      }

      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PART_EDIT', 'PART_REPLACEMENT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(id),
          `Updated part replacement report ${existing.report_number}`,
          req.ip || '127.0.0.1',
          nowIso
        ]
      );
    });

    res.json({
      success: true,
      message: `Report ${existing.report_number} updated successfully.`
    });
  } catch (err: any) {
    console.error('Update part replacement error:', err);
    res.status(500).json({ success: false, message: 'Failed to update part replacement report.' });
  }
});

// ===================== DELETE MANUAL PART REPLACEMENT (ADMIN / COORDINATOR) =====================
router.delete('/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ success: false, message: 'Invalid report ID.' });
    return;
  }

  const existing = await queryOne<any>(
    'SELECT id, report_number, source_ticket_id FROM part_replacements WHERE id = ?;',
    [id]
  );
  if (!existing) {
    res.status(404).json({ success: false, message: 'Part replacement report not found.' });
    return;
  }

  if (existing.source_ticket_id !== null && existing.source_ticket_id !== undefined) {
    res.status(400).json({
      success: false,
      message: 'Reports synced from Call Center cannot be deleted directly. Manage them from the Call Center ticket.'
    });
    return;
  }

  const nowIso = new Date().toISOString();
  try {
    await transaction(async () => {
      await execute('DELETE FROM part_replacement_items WHERE replacement_id = ?;', [id]);
      await execute('DELETE FROM part_replacements WHERE id = ?;', [id]);
      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PART_DELETE', 'PART_REPLACEMENT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(id),
          `Deleted part replacement report ${existing.report_number}`,
          req.ip || '127.0.0.1',
          nowIso
        ]
      );
    });

    res.json({
      success: true,
      message: `Part replacement report ${existing.report_number} deleted successfully.`
    });
  } catch (err: any) {
    console.error('Delete part replacement error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete part replacement report.' });
  }
});

export default router;
