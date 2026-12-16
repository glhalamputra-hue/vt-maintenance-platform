import { Router, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { execute, queryAll, queryOne } from '../db.js';
import { requireAuth, verifyToken } from '../middleware/auth.js';
import {
  classifyIndonesiaDay,
  getIndonesiaPublicHolidaysForYear
} from '../services/indonesiaHolidays.js';

const router = Router();

function getVendorGroup(vendorName?: string | null): 'VERTEX' | 'APEX' | 'KINETIX' | 'OTHER' {
  const up = (vendorName || '').trim().toUpperCase();
  if (up.includes('VERTEX')) return 'VERTEX';
  if (up.includes('APEX')) return 'APEX';
  if (up.includes('KINETIX')) return 'KINETIX';
  return 'OTHER';
}

function formatVendorDisplay(vendorName?: string | null): string {
  const group = getVendorGroup(vendorName);
  if (group !== 'OTHER') return group;
  return (vendorName || '').trim() || '-';
}

function isEscalatorType(unitType?: string | null): boolean {
  const ut = (unitType || '').toLowerCase();
  return ut.includes('esk') || ut.includes('esc');
}

function calcDurationMinutes(
  problemDate?: string | null,
  problemTime?: string | null,
  closeDate?: string | null,
  closeTime?: string | null
): number | null {
  if (!problemDate || !closeDate) return null;
  const pDate = problemDate.trim().slice(0, 10);
  const cDate = closeDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate) || !/^\d{4}-\d{2}-\d{2}$/.test(cDate)) return null;

  const normalizeTime = (t?: string | null) => {
    const raw = (t || '00:00').trim();
    const m = raw.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return '00:00:00';
    return `${m[1].padStart(2, '0')}:${m[2]}:00`;
  };

  const startMs = Date.parse(`${pDate}T${normalizeTime(problemTime)}Z`);
  const endMs = Date.parse(`${cDate}T${normalizeTime(closeTime)}Z`);
  if (isNaN(startMs) || isNaN(endMs)) return null;

  const diffMin = Math.round((endMs - startMs) / 60000);
  if (diffMin < 0 || diffMin > 365 * 24 * 60) return null;
  return diffMin;
}

function formatDurationLabel(minutes: number | null): string {
  if (minutes === null || minutes === undefined || isNaN(minutes)) return '-';
  if (minutes < 60) return `${minutes}m`;
  const days = Math.floor(minutes / 1440);
  const hrs = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) {
    return hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  }
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function getWibToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function shiftDateDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function buildFilterWhere(query: Request['query']) {
  const {
    period = 'all',
    start_date,
    end_date,
    unit_type,
    vendor_group,
    area,
    unit_id
  } = query;

  const conditions: string[] = ["t.status = 'CLOSE'", "t.approval_status = 'Approved'"];
  const params: any[] = [];

  const todayWib = getWibToday();

  if (period === 'today') {
    conditions.push('t.problem_date = ?');
    params.push(todayWib);
  } else if (period === 'week') {
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(shiftDateDays(todayWib, -7), todayWib);
  } else if (period === 'this_month') {
    const firstOfMonth = `${todayWib.slice(0, 7)}-01`;
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(firstOfMonth, todayWib);
  } else if (period === 'month') {
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(shiftDateDays(todayWib, -30), todayWib);
  } else if (period === 'custom') {
    if (start_date && typeof start_date === 'string' && start_date.trim()) {
      conditions.push('t.problem_date >= ?');
      params.push(start_date.trim());
    }
    if (end_date && typeof end_date === 'string' && end_date.trim()) {
      conditions.push('t.problem_date <= ?');
      params.push(end_date.trim());
    }
  } else {
    // Allow explicit start_date / end_date even when period is omitted
    if (start_date && typeof start_date === 'string' && start_date.trim()) {
      conditions.push('t.problem_date >= ?');
      params.push(start_date.trim());
    }
    if (end_date && typeof end_date === 'string' && end_date.trim()) {
      conditions.push('t.problem_date <= ?');
      params.push(end_date.trim());
    }
  }

  if (unit_type === 'Elevator') {
    conditions.push("t.unit_type = 'Elevator'");
  } else if (unit_type === 'Eskalator' || unit_type === 'Escalator') {
    conditions.push("t.unit_type = 'Eskalator'");
  }

  const vg = typeof vendor_group === 'string' ? vendor_group.trim().toUpperCase() : '';
  if (vg === 'KINETIX') {
    conditions.push("LOWER(v.name) LIKE '%kinetix%'");
  } else if (vg === 'VERTEX') {
    conditions.push("LOWER(v.name) LIKE '%vertex%'");
  } else if (vg === 'APEX') {
    conditions.push("LOWER(v.name) LIKE '%apex%'");
  }

  if (area && typeof area === 'string' && ['North Wing', 'South Wing', 'Central Atrium'].includes(area.trim())) {
    conditions.push('u.area = ?');
    params.push(area.trim());
  }

  if (unit_id && typeof unit_id === 'string' && /^\d+$/.test(unit_id.trim())) {
    conditions.push('t.unit_id = ?');
    params.push(parseInt(unit_id.trim(), 10));
  }

  return { conditions, params };
}

function sanitizeFormula(value: any): any {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('=') || trimmed.startsWith('+') || trimmed.startsWith('-') || trimmed.startsWith('@')) {
      return `'${value}`;
    }
    return value;
  }
  return value ?? '';
}

function parseExcelDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!clean || clean === '-') return null;
  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return new Date(Date.UTC(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10)));
  }
  const d = new Date(clean);
  if (!isNaN(d.getTime())) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d).split('-');
    return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
  }
  return null;
}

function parseExcelDateTimeWIB(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!clean || clean === '-') return null;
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
  return parseExcelDate(clean);
}

// GET /api/category-analytics/summary
router.get('/summary', requireAuth, async (req: Request, res: Response) => {
  try {
    const { conditions, params } = buildFilterWhere(req.query);
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const {
      unit_type,
      vendor_group,
      area,
      unit_id
    } = req.query;

    const sql = `
      SELECT
        t.id,
        t.ticket_number,
        t.problem_date,
        t.problem_time,
        t.close_date,
        t.close_time,
        t.unit_type,
        t.vendor_id,
        v.name as vendor_name,
        t.unit_id,
        u.name as unit_name,
        u.area as unit_area,
        t.finding_category,
        t.problem_detail_text,
        t.additional_finding,
        t.component,
        t.error_code,
        t.last_pm_date,
        t.breakdown_type_id,
        bt.name as breakdown_type_name,
        t.reporter_name,
        t.closed_by,
        t.is_entrapment,
        t.is_escalator_shutdown,
        t.coordinator_category,
        t.categorized_by,
        t.categorized_at,
        t.approved_by,
        t.approved_at
      FROM tickets t
      LEFT JOIN vendors v ON t.vendor_id = v.id
      LEFT JOIN units u ON t.unit_id = u.id
      LEFT JOIN breakdown_types bt ON t.breakdown_type_id = bt.id
      ${whereClause}
      ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC;
    `;

    // Fleet units & currently OPEN tickets filter (scoped by unit_type / vendor_group / area / unit_id)
    const fleetConditions: string[] = ['u.is_active = 1'];
    const fleetParams: any[] = [];
    const openConditions: string[] = ["t.status = 'OPEN'"];
    const openParams: any[] = [];

    if (unit_type === 'Elevator') {
      fleetConditions.push("u.unit_type = 'Elevator'");
      openConditions.push("t.unit_type = 'Elevator'");
    } else if (unit_type === 'Eskalator' || unit_type === 'Escalator') {
      fleetConditions.push("u.unit_type = 'Eskalator'");
      openConditions.push("t.unit_type = 'Eskalator'");
    }

    const vgFleet = typeof vendor_group === 'string' ? vendor_group.trim().toUpperCase() : '';
    if (vgFleet === 'KINETIX') {
      fleetConditions.push("LOWER(v.name) LIKE '%kinetix%'");
      openConditions.push("LOWER(v.name) LIKE '%kinetix%'");
    } else if (vgFleet === 'VERTEX') {
      fleetConditions.push("LOWER(v.name) LIKE '%vertex%'");
      openConditions.push("LOWER(v.name) LIKE '%vertex%'");
    } else if (vgFleet === 'APEX') {
      fleetConditions.push("LOWER(v.name) LIKE '%apex%'");
      openConditions.push("LOWER(v.name) LIKE '%apex%'");
    }

    if (area && typeof area === 'string' && ['North Wing', 'South Wing', 'Central Atrium'].includes(area.trim())) {
      fleetConditions.push('u.area = ?');
      fleetParams.push(area.trim());
      openConditions.push('u.area = ?');
      openParams.push(area.trim());
    }

    if (unit_id && typeof unit_id === 'string' && /^\d+$/.test(unit_id.trim())) {
      fleetConditions.push('u.id = ?');
      fleetParams.push(parseInt(unit_id.trim(), 10));
      openConditions.push('t.unit_id = ?');
      openParams.push(parseInt(unit_id.trim(), 10));
    }

    const [rows, activeUnits, openTicketRows, masterErrorCodes, approvedPmRows] = await Promise.all([
      queryAll<any>(sql, params),
      queryAll<{ id: number; name: string; unit_type: string; area: string | null }>(
        `SELECT u.id, u.name, u.unit_type, u.area
         FROM units u
         LEFT JOIN vendors v ON u.vendor_id = v.id
         WHERE ${fleetConditions.join(' AND ')};`,
        fleetParams
      ),
      queryAll<{ id: number; unit_id: number; unit_type: string; is_escalator_shutdown: number | null; is_entrapment: number | null }>(
        `SELECT t.id, t.unit_id, t.unit_type, t.is_escalator_shutdown, t.is_entrapment
         FROM tickets t
         LEFT JOIN vendors v ON t.vendor_id = v.id
         LEFT JOIN units u ON t.unit_id = u.id
         WHERE ${openConditions.join(' AND ')};`,
        openParams
      ),
      queryAll<{ code: string; description: string | null }>(
        `SELECT code, description FROM error_codes WHERE is_active = 1;`
      ),
      queryAll<{ unit_id: number; pm_date: string }>(
        `SELECT unit_id, pm_date FROM pm_reports WHERE approval_status = 'Approved' ORDER BY pm_date DESC;`
      ).catch(() => [] as Array<{ unit_id: number; pm_date: string }>)
    ]);

    const categorizedRows = rows.filter(
      (r) =>
        r.coordinator_category === 'Breakdown' ||
        r.coordinator_category === 'Inconvenience' ||
        r.coordinator_category === 'Eksternal'
    );
    const needCategoryRows = rows.filter(
      (r) =>
        !r.coordinator_category ||
        !['Breakdown', 'Inconvenience', 'Eksternal'].includes(r.coordinator_category)
    );

    const breakdownRows = categorizedRows.filter((r) => r.coordinator_category === 'Breakdown');
    const inconvenienceRows = categorizedRows.filter((r) => r.coordinator_category === 'Inconvenience');
    const eksternalRows = categorizedRows.filter((r) => r.coordinator_category === 'Eksternal');

    const totalCategorized = categorizedRows.length;
    const pct = (count: number) => (totalCategorized > 0 ? Math.round((count / totalCategorized) * 100) : 0);

    // Breakdown MTTR & Operational Impact
    const breakdownDurations: number[] = [];
    let breakdownEscalatorShutdownCount = 0;
    let breakdownEntrapmentCount = 0;
    let allEscalatorShutdownCount = 0;
    let allEntrapmentCount = 0;

    for (const r of categorizedRows) {
      if (Number(r.is_escalator_shutdown) === 1) allEscalatorShutdownCount++;
      if (Number(r.is_entrapment) === 1) allEntrapmentCount++;
    }

    for (const r of breakdownRows) {
      const dur = calcDurationMinutes(r.problem_date, r.problem_time, r.close_date, r.close_time);
      if (dur !== null) breakdownDurations.push(dur);
      if (Number(r.is_escalator_shutdown) === 1) breakdownEscalatorShutdownCount++;
      if (Number(r.is_entrapment) === 1) breakdownEntrapmentCount++;
    }

    const breakdownMttrMinutes =
      breakdownDurations.length > 0
        ? Math.round(breakdownDurations.reduce((a, b) => a + b, 0) / breakdownDurations.length)
        : null;
    const breakdownMaxMinutes =
      breakdownDurations.length > 0 ? Math.max(...breakdownDurations) : null;

    // Daily Trend across all categorized tickets (including Elevator vs Escalator Breakdown split)
    const trendMap = new Map<
      string,
      {
        date: string;
        total: number;
        breakdown: number;
        elevator_breakdown: number;
        escalator_breakdown: number;
        inconvenience: number;
        eksternal: number;
      }
    >();
    for (const r of categorizedRows) {
      const d = (r.problem_date || '').slice(0, 10);
      if (!d) continue;
      if (!trendMap.has(d)) {
        trendMap.set(d, {
          date: d,
          total: 0,
          breakdown: 0,
          elevator_breakdown: 0,
          escalator_breakdown: 0,
          inconvenience: 0,
          eksternal: 0
        });
      }
      const entry = trendMap.get(d)!;
      entry.total += 1;
      if (r.coordinator_category === 'Breakdown') {
        entry.breakdown += 1;
        if (isEscalatorType(r.unit_type)) entry.escalator_breakdown += 1;
        else entry.elevator_breakdown += 1;
      } else if (r.coordinator_category === 'Inconvenience') {
        entry.inconvenience += 1;
      } else if (r.coordinator_category === 'Eksternal') {
        entry.eksternal += 1;
      }
    }
    const dailyTrend = Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Vendor Summary (VERTEX, APEX, KINETIX)
    const vendorMap: Record<
      'VERTEX' | 'APEX' | 'KINETIX',
      {
        vendor_group: 'VERTEX' | 'APEX' | 'KINETIX';
        total: number;
        breakdown: number;
        inconvenience: number;
        eksternal: number;
        elevator_breakdown: number;
        escalator_breakdown: number;
        breakdown_durations: number[];
      }
    > = {
      VERTEX: {
        vendor_group: 'VERTEX',
        total: 0,
        breakdown: 0,
        inconvenience: 0,
        eksternal: 0,
        elevator_breakdown: 0,
        escalator_breakdown: 0,
        breakdown_durations: []
      },
      APEX: {
        vendor_group: 'APEX',
        total: 0,
        breakdown: 0,
        inconvenience: 0,
        eksternal: 0,
        elevator_breakdown: 0,
        escalator_breakdown: 0,
        breakdown_durations: []
      },
      KINETIX: {
        vendor_group: 'KINETIX',
        total: 0,
        breakdown: 0,
        inconvenience: 0,
        eksternal: 0,
        elevator_breakdown: 0,
        escalator_breakdown: 0,
        breakdown_durations: []
      }
    };

    const unitTypeSplitRaw = {
      Elevator: {
        total: 0,
        breakdown: 0,
        inconvenience: 0,
        eksternal: 0,
        breakdown_durations: [] as number[],
        entrapment_count: 0,
        escalator_shutdown_count: 0
      },
      Eskalator: {
        total: 0,
        breakdown: 0,
        inconvenience: 0,
        eksternal: 0,
        breakdown_durations: [] as number[],
        entrapment_count: 0,
        escalator_shutdown_count: 0
      }
    };

    const areaMap: Record<
      string,
      { area: string; total: number; breakdown: number; inconvenience: number; eksternal: number }
    > = {
      'North Wing': { area: 'North Wing', total: 0, breakdown: 0, inconvenience: 0, eksternal: 0 },
      'South Wing': { area: 'South Wing', total: 0, breakdown: 0, inconvenience: 0, eksternal: 0 },
      'Central Atrium': { area: 'Central Atrium', total: 0, breakdown: 0, inconvenience: 0, eksternal: 0 }
    };

    // Per-Unit Aggregation
    const unitAggMap = new Map<
      number,
      {
        unit_id: number;
        unit_name: string;
        unit_type: 'Elevator' | 'Eskalator';
        vendor_name: string;
        unit_area: string | null;
        breakdown_count: number;
        inconvenience_count: number;
        eksternal_count: number;
        total_categorized: number;
        durations: number[];
        last_breakdown_date: string | null;
        findings: Map<string, number>;
        escalator_shutdown_count: number;
        entrapment_count: number;
      }
    >();

    // Findings & Components by category
    const findingsByCat: Record<string, Map<string, { count: number; breakdown: number; inconvenience: number; eksternal: number }>> = {
      all: new Map(),
      Breakdown: new Map(),
      Inconvenience: new Map(),
      Eksternal: new Map()
    };

    const componentsByCat: Record<string, Map<string, number>> = {
      all: new Map(),
      Breakdown: new Map(),
      Inconvenience: new Map(),
      Eksternal: new Map()
    };

    for (const r of categorizedRows) {
      const cat = r.coordinator_category as 'Breakdown' | 'Inconvenience' | 'Eksternal';
      const isEsc = isEscalatorType(r.unit_type);
      const utKey = isEsc ? 'Eskalator' : 'Elevator';
      const dur = calcDurationMinutes(r.problem_date, r.problem_time, r.close_date, r.close_time);

      // Unit type split
      unitTypeSplitRaw[utKey].total += 1;
      if (cat === 'Breakdown') {
        unitTypeSplitRaw[utKey].breakdown += 1;
        if (dur !== null) unitTypeSplitRaw[utKey].breakdown_durations.push(dur);
        if (Number(r.is_entrapment) === 1) unitTypeSplitRaw[utKey].entrapment_count += 1;
        if (Number(r.is_escalator_shutdown) === 1) unitTypeSplitRaw[utKey].escalator_shutdown_count += 1;
      } else if (cat === 'Inconvenience') {
        unitTypeSplitRaw[utKey].inconvenience += 1;
      } else if (cat === 'Eksternal') {
        unitTypeSplitRaw[utKey].eksternal += 1;
      }

      // Vendor summary
      const vg = getVendorGroup(r.vendor_name);
      if (vg !== 'OTHER') {
        const vm = vendorMap[vg];
        vm.total += 1;
        if (cat === 'Breakdown') {
          vm.breakdown += 1;
          if (isEsc) vm.escalator_breakdown += 1;
          else vm.elevator_breakdown += 1;
          if (dur !== null) vm.breakdown_durations.push(dur);
        } else if (cat === 'Inconvenience') {
          vm.inconvenience += 1;
        } else if (cat === 'Eksternal') {
          vm.eksternal += 1;
        }
      }

      // Area distribution
      if (r.unit_area && areaMap[r.unit_area]) {
        const am = areaMap[r.unit_area];
        am.total += 1;
        if (cat === 'Breakdown') am.breakdown += 1;
        else if (cat === 'Inconvenience') am.inconvenience += 1;
        else if (cat === 'Eksternal') am.eksternal += 1;
      }

      // Unit aggregation
      if (r.unit_id) {
        if (!unitAggMap.has(r.unit_id)) {
          unitAggMap.set(r.unit_id, {
            unit_id: r.unit_id,
            unit_name: r.unit_name || `Unit #${r.unit_id}`,
            unit_type: utKey,
            vendor_name: formatVendorDisplay(r.vendor_name),
            unit_area: r.unit_area || null,
            breakdown_count: 0,
            inconvenience_count: 0,
            eksternal_count: 0,
            total_categorized: 0,
            durations: [],
            last_breakdown_date: null,
            findings: new Map(),
            escalator_shutdown_count: 0,
            entrapment_count: 0
          });
        }
        const ua = unitAggMap.get(r.unit_id)!;
        ua.total_categorized += 1;
        if (cat === 'Breakdown') {
          ua.breakdown_count += 1;
          if (dur !== null) ua.durations.push(dur);
          if (r.problem_date && (!ua.last_breakdown_date || r.problem_date > ua.last_breakdown_date)) {
            ua.last_breakdown_date = r.problem_date;
          }
          if (Number(r.is_escalator_shutdown) === 1) ua.escalator_shutdown_count += 1;
          if (Number(r.is_entrapment) === 1) ua.entrapment_count += 1;
          const findingLabel = (r.finding_category || r.problem_detail_text || '').trim();
          if (findingLabel) {
            ua.findings.set(findingLabel, (ua.findings.get(findingLabel) || 0) + 1);
          }
        } else if (cat === 'Inconvenience') {
          ua.inconvenience_count += 1;
        } else if (cat === 'Eksternal') {
          ua.eksternal_count += 1;
        }
      }

      // Findings aggregation
      const findingName = (r.finding_category || r.problem_detail_text || '').trim();
      if (findingName) {
        for (const bucket of ['all', cat]) {
          const map = findingsByCat[bucket];
          if (!map.has(findingName)) {
            map.set(findingName, { count: 0, breakdown: 0, inconvenience: 0, eksternal: 0 });
          }
          const fObj = map.get(findingName)!;
          fObj.count += 1;
          if (cat === 'Breakdown') fObj.breakdown += 1;
          else if (cat === 'Inconvenience') fObj.inconvenience += 1;
          else if (cat === 'Eksternal') fObj.eksternal += 1;
        }
      }

      // Components aggregation
      if (r.component && typeof r.component === 'string') {
        const parts = r.component
          .split(',')
          .map((p: string) => p.trim())
          .filter((p: string) => p && p.toUpperCase() !== 'N/A' && p !== '-');
        for (const comp of parts) {
          for (const bucket of ['all', cat]) {
            componentsByCat[bucket].set(comp, (componentsByCat[bucket].get(comp) || 0) + 1);
          }
        }
      }
    }

    const vendorSummary = (['VERTEX', 'APEX', 'KINETIX'] as const).map((k) => {
      const vm = vendorMap[k];
      return {
        vendor_group: vm.vendor_group,
        total: vm.total,
        breakdown: vm.breakdown,
        inconvenience: vm.inconvenience,
        eksternal: vm.eksternal,
        elevator_breakdown: vm.elevator_breakdown,
        escalator_breakdown: vm.escalator_breakdown,
        avg_mttr_minutes:
          vm.breakdown_durations.length > 0
            ? Math.round(vm.breakdown_durations.reduce((a, b) => a + b, 0) / vm.breakdown_durations.length)
            : null
      };
    });

    const areaDistribution = Object.values(areaMap).sort(
      (a, b) => b.breakdown - a.breakdown || b.total - a.total
    );

    const allUnitsBreakdown = Array.from(unitAggMap.values())
      .map((u) => {
        let topFinding = '-';
        let topFindingCount = 0;
        u.findings.forEach((cnt, name) => {
          if (cnt > topFindingCount) {
            topFinding = name;
            topFindingCount = cnt;
          }
        });
        return {
          unit_id: u.unit_id,
          unit_name: u.unit_name,
          unit_type: u.unit_type,
          vendor_name: u.vendor_name,
          unit_area: u.unit_area,
          breakdown_count: u.breakdown_count,
          inconvenience_count: u.inconvenience_count,
          eksternal_count: u.eksternal_count,
          total_categorized: u.total_categorized,
          avg_mttr_minutes:
            u.durations.length > 0
              ? Math.round(u.durations.reduce((a, b) => a + b, 0) / u.durations.length)
              : null,
          last_breakdown_date: u.last_breakdown_date,
          top_finding: topFinding,
          escalator_shutdown_count: u.escalator_shutdown_count,
          entrapment_count: u.entrapment_count
        };
      })
      .sort((a, b) => b.breakdown_count - a.breakdown_count || b.total_categorized - a.total_categorized);

    const breakdownUniqueUnitsCount = allUnitsBreakdown.filter((u) => u.breakdown_count >= 1).length;
    const breakdownRecurringUnitsCount = allUnitsBreakdown.filter((u) => u.breakdown_count >= 2).length;
    const topBreakdownUnits = allUnitsBreakdown.filter((u) => u.breakdown_count > 0).slice(0, 15);
    const topBreakdownUnitsByType = {
      Elevator: allUnitsBreakdown.filter((u) => u.breakdown_count > 0 && u.unit_type === 'Elevator').slice(0, 15),
      Eskalator: allUnitsBreakdown.filter((u) => u.breakdown_count > 0 && u.unit_type === 'Eskalator').slice(0, 15)
    };
    const topCategorizedUnits = allUnitsBreakdown.slice(0, 10);

    const totalBreakdownsAll = breakdownRows.length;
    const buildUnitTypeSummary = (key: 'Elevator' | 'Eskalator') => {
      const raw = unitTypeSplitRaw[key];
      const unitsOfType = allUnitsBreakdown.filter((u) => u.unit_type === key && u.breakdown_count > 0);
      return {
        total: raw.total,
        breakdown: raw.breakdown,
        inconvenience: raw.inconvenience,
        eksternal: raw.eksternal,
        breakdown_pct: totalBreakdownsAll > 0 ? Math.round((raw.breakdown / totalBreakdownsAll) * 100) : 0,
        avg_mttr_minutes:
          raw.breakdown_durations.length > 0
            ? Math.round(raw.breakdown_durations.reduce((a, b) => a + b, 0) / raw.breakdown_durations.length)
            : null,
        max_mttr_minutes:
          raw.breakdown_durations.length > 0 ? Math.max(...raw.breakdown_durations) : null,
        unique_units: unitsOfType.length,
        recurring_units: unitsOfType.filter((u) => u.breakdown_count >= 2).length,
        entrapment_count: raw.entrapment_count,
        escalator_shutdown_count: raw.escalator_shutdown_count
      };
    };

    const unitTypeSplit = {
      Elevator: buildUnitTypeSummary('Elevator'),
      Eskalator: buildUnitTypeSummary('Eskalator')
    };

    const serializeFindings = (bucket: string) =>
      Array.from(findingsByCat[bucket].entries())
        .map(([name, val]) => ({
          name,
          count: val.count,
          breakdown_count: val.breakdown,
          inconvenience_count: val.inconvenience,
          eksternal_count: val.eksternal
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

    const serializeComponents = (bucket: string) =>
      Array.from(componentsByCat[bucket].entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

    const recentReports = [...categorizedRows]
      .sort((a, b) => {
        const ca = a.categorized_at || '';
        const cb = b.categorized_at || '';
        if (cb !== ca) return cb.localeCompare(ca);
        if ((b.problem_date || '') !== (a.problem_date || '')) {
          return (b.problem_date || '').localeCompare(a.problem_date || '');
        }
        return b.id - a.id;
      })
      .slice(0, 10)
      .map((r) => ({
        ...r,
        vendor_name: formatVendorDisplay(r.vendor_name),
        duration_minutes: calcDurationMinutes(r.problem_date, r.problem_time, r.close_date, r.close_time)
      }));

    // =========================================================================
    // Extended PDF-Style Breakdown Analytics (100% Real DB Data)
    // =========================================================================

    // 1. Equipment Status (Active Fleet vs Currently Open Out-of-Service Units)
    const totalEquipment = activeUnits.length;
    const activeUnitIdSet = new Set(activeUnits.map((u) => Number(u.id)));
    const outOfServiceUnitIds = new Set<number>();
    for (const ot of openTicketRows) {
      const uid = Number(ot.unit_id);
      if (uid && (activeUnitIdSet.size === 0 || activeUnitIdSet.has(uid))) {
        outOfServiceUnitIds.add(uid);
      }
    }
    const outOfServiceCount = outOfServiceUnitIds.size;
    const runningEquipment = Math.max(0, totalEquipment - outOfServiceCount);
    const equipmentStatus = {
      totalEquipment,
      runningEquipment,
      outOfService: outOfServiceCount,
      runningPct: totalEquipment > 0 ? Math.round((runningEquipment / totalEquipment) * 100) : 0,
      outOfServicePct: totalEquipment > 0 ? Math.round((outOfServiceCount / totalEquipment) * 100) : 0
    };

    // 2. 10-Day Post-Maintenance Helper (uses ticket.last_pm_date or latest Approved PM report <= problem_date)
    const pmDatesByUnit = new Map<number, string[]>();
    for (const pm of approvedPmRows) {
      const uid = Number(pm.unit_id);
      const dt = (pm.pm_date || '').trim().slice(0, 10);
      if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) continue;
      if (!pmDatesByUnit.has(uid)) pmDatesByUnit.set(uid, []);
      pmDatesByUnit.get(uid)!.push(dt);
    }

    const isPostMaintenance10d = (r: any): boolean => {
      const pDate = (r.problem_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate)) return false;
      const pMs = Date.parse(`${pDate}T12:00:00Z`);
      if (isNaN(pMs)) return false;

      let refPm = (r.last_pm_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(refPm)) {
        const unitPms = pmDatesByUnit.get(Number(r.unit_id)) || [];
        // unitPms is sorted DESC
        const priorPm = unitPms.find((d) => d <= pDate);
        refPm = priorPm || '';
      }
      if (!refPm) return false;
      const pmMs = Date.parse(`${refPm}T12:00:00Z`);
      if (isNaN(pmMs)) return false;
      const diffDays = Math.round((pMs - pmMs) / 86400000);
      return diffDays >= 0 && diffDays <= 10;
    };

    // 3. Monthly Summary (Breakdown, Inconvenience, Eksternal, <10 Day Post-PM, Weekday vs Weekend)
    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = new Map<
      string,
      {
        month: string;
        breakdown: number;
        inconvenience: number;
        eksternal: number;
        postMaintenance10d: number;
        weekday: number;
        weekend: number;
      }
    >();

    let postMaintenance10dCount = 0;
    let weekdayBreakdownTotal = 0;
    let weekendBreakdownTotal = 0;

    for (const r of categorizedRows) {
      const pDate = (r.problem_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate)) continue;
      const ym = pDate.slice(0, 7);
      if (!monthlyMap.has(ym)) {
        monthlyMap.set(ym, {
          month: ym,
          breakdown: 0,
          inconvenience: 0,
          eksternal: 0,
          postMaintenance10d: 0,
          weekday: 0,
          weekend: 0
        });
      }
      const entry = monthlyMap.get(ym)!;
      if (r.coordinator_category === 'Breakdown') {
        entry.breakdown += 1;
        if (isPostMaintenance10d(r)) {
          entry.postMaintenance10d += 1;
          postMaintenance10dCount += 1;
        }
        const dayInfo = classifyIndonesiaDay(pDate);
        if (dayInfo.isWeekendOrHoliday) {
          entry.weekend += 1;
          weekendBreakdownTotal += 1;
        } else {
          entry.weekday += 1;
          weekdayBreakdownTotal += 1;
        }
      } else if (r.coordinator_category === 'Inconvenience') {
        entry.inconvenience += 1;
      } else if (r.coordinator_category === 'Eksternal') {
        entry.eksternal += 1;
      }
    }

    const sortedMonths = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));
    const distinctYears = new Set(sortedMonths.map((m) => m.month.slice(0, 4)));
    const includeYearInLabel = distinctYears.size > 1;
    const monthlySummary = sortedMonths.map((m) => {
      const [yStr, mStr] = m.month.split('-');
      const mIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
      const shortMonth = MONTH_NAMES[mIdx];
      return {
        ...m,
        label: includeYearInLabel ? `${shortMonth} '${yStr.slice(2)}` : shortMonth,
        fullLabel: `${shortMonth} ${yStr}`
      };
    });

    // 4. Unit Breakdown Operational Status (Donut Chart)
    let statusOperational = 0;
    let statusShutdownOff = 0;
    let statusEntrapment = 0;
    for (const r of breakdownRows) {
      const isOff =
        Number(r.is_escalator_shutdown) === 1 ||
        (r.breakdown_type_name || '').toLowerCase().includes('harus off');
      const isEntrap = Number(r.is_entrapment) === 1;
      if (isEntrap) {
        statusEntrapment += 1;
      } else if (isOff) {
        statusShutdownOff += 1;
      } else {
        statusOperational += 1;
      }
    }
    const statusOutOfServiceOpen = openTicketRows.length;
    const statusGrandTotal =
      statusOperational + statusShutdownOff + statusEntrapment + statusOutOfServiceOpen;
    const unitBreakdownStatus = [
      {
        key: 'operational',
        label: 'Dapat Beroperasi Kembali',
        count: statusOperational,
        pct: statusGrandTotal > 0 ? Math.round((statusOperational / statusGrandTotal) * 100) : 0
      },
      {
        key: 'shutdown',
        label: 'Perlu di Off / Shutdown',
        count: statusShutdownOff,
        pct: statusGrandTotal > 0 ? Math.round((statusShutdownOff / statusGrandTotal) * 100) : 0
      },
      {
        key: 'entrapment',
        label: 'Entrapment (Lift)',
        count: statusEntrapment,
        pct: statusGrandTotal > 0 ? Math.round((statusEntrapment / statusGrandTotal) * 100) : 0
      },
      {
        key: 'open',
        label: 'Tidak Beroperasi (Open)',
        count: statusOutOfServiceOpen,
        pct: statusGrandTotal > 0 ? Math.round((statusOutOfServiceOpen / statusGrandTotal) * 100) : 0
      }
    ];

    // 5. Most Frequent Error Codes & Master Descriptions
    const errorDescMap = new Map<string, { displayCode: string; description: string }>();
    for (const ec of masterErrorCodes) {
      const norm = (ec.code || '').replace(/\s+/g, '').toUpperCase();
      if (norm) {
        errorDescMap.set(norm, {
          displayCode: ec.code.trim(),
          description: (ec.description || '').trim()
        });
      }
    }

    const errorCodeCounts = new Map<string, { code: string; count: number; description: string }>();
    let breakdownWithoutErrorCode = 0;
    for (const r of breakdownRows) {
      const raw = (r.error_code || '').trim();
      if (!raw || raw === '-' || raw.toUpperCase() === 'N/A' || raw.toUpperCase() === 'NONE') {
        breakdownWithoutErrorCode += 1;
        continue;
      }
      const tokens = raw
        .split(/[,;/]+/)
        .map((s: string) => s.trim())
        .filter((s: string) => s && s !== '-' && s.toUpperCase() !== 'N/A');
      if (tokens.length === 0) {
        breakdownWithoutErrorCode += 1;
        continue;
      }
      for (const tok of tokens) {
        const norm = tok.replace(/\s+/g, '').toUpperCase();
        const master = errorDescMap.get(norm);
        const displayCode = master?.displayCode || tok.toUpperCase();
        const desc = master?.description || 'Indikator panel tercatat pada tiket breakdown';
        if (!errorCodeCounts.has(norm)) {
          errorCodeCounts.set(norm, { code: displayCode, count: 0, description: desc });
        }
        errorCodeCounts.get(norm)!.count += 1;
      }
    }

    const topErrorCodes = Array.from(errorCodeCounts.values())
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
      .slice(0, 8);

    // 6. Recurring Units (>= 2 Breakdowns)
    const recurringBreakdownUnits = allUnitsBreakdown
      .filter((u) => u.breakdown_count >= 2)
      .slice(0, 15);

    // 7. Unit Health by Area (Healthy = 0 breakdowns vs Sick = >= 1 breakdown)
    const breakdownUnitIdSet = new Set<number>();
    for (const r of breakdownRows) {
      if (r.unit_id) breakdownUnitIdSet.add(Number(r.unit_id));
    }
    const unitHealthByArea = (['North Wing', 'South Wing', 'Central Atrium'] as const).map((areaName) => {
      const areaFleet = activeUnits.filter((u) => u.area === areaName);
      const totalUnits = areaFleet.length;
      const sickUnits = areaFleet.filter((u) => breakdownUnitIdSet.has(Number(u.id))).length;
      const healthyUnits = Math.max(0, totalUnits - sickUnits);
      return {
        area: areaName,
        totalUnits,
        healthyUnits,
        sickUnits,
        healthyPct: totalUnits > 0 ? Math.round((healthyUnits / totalUnits) * 100) : 0
      };
    });

    // 8. Breakdown Types Classification (Elektrikal / Elektronik / Mekanikal)
    const classifyBreakdownType = (r: any): 'Elektrikal' | 'Elektronik' | 'Mekanikal' => {
      const combined = [
        r.finding_category,
        r.problem_detail_text,
        r.additional_finding,
        r.component,
        r.breakdown_type_name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const hasErrorCode =
        Boolean(r.error_code) &&
        r.error_code.trim() !== '' &&
        r.error_code.trim() !== '-' &&
        r.error_code.trim().toUpperCase() !== 'N/A';

      if (
        /elektronik|inverter|pcb|controller|plc|pes|pem|module|modul|board|display|indikator|sensor|encoder|micro|software|cpu|panel|card|igbt|vfd/.test(
          combined
        )
      ) {
        return 'Elektronik';
      }
      if (
        /elektrik|motor|switch|kontaktor|contactor|relay|brake|coil|lampu|lighting|pencahayaan|listrik|statis|power|wiring|kabel|tombol|button|fuse|mcb|kipas|fan|emergency|safety contact/.test(
          combined
        )
      ) {
        return 'Elektrikal';
      }
      if (
        /mekanik|step|chain|handrail|comb|roller|belt|bearing|gear|pintu|door|rope|sling|rail|pulley|noise|suara|getaran|vibrasi|kebocoran|skirt|balustrade|sprocket|shaft|guide|shoe/.test(
          combined
        )
      ) {
        return 'Mekanikal';
      }
      if (hasErrorCode) return 'Elektronik';
      return 'Mekanikal';
    };

    const typeCounts: Record<'Elektrikal' | 'Elektronik' | 'Mekanikal', number> = {
      Elektrikal: 0,
      Elektronik: 0,
      Mekanikal: 0
    };
    for (const r of breakdownRows) {
      typeCounts[classifyBreakdownType(r)] += 1;
    }
    const btTotal = breakdownRows.length;
    const breakdownTypes = (['Elektrikal', 'Elektronik', 'Mekanikal'] as const).map((name) => ({
      name,
      count: typeCounts[name],
      pct: btTotal > 0 ? Math.round((typeCounts[name] / btTotal) * 100) : 0
    }));

    res.json({
      success: true,
      data: {
        kpis: {
          totalCategorized,
          breakdownCount: breakdownRows.length,
          breakdownPct: pct(breakdownRows.length),
          inconvenienceCount: inconvenienceRows.length,
          inconveniencePct: pct(inconvenienceRows.length),
          eksternalCount: eksternalRows.length,
          eksternalPct: pct(eksternalRows.length),
          needCategoryCount: needCategoryRows.length,
          postMaintenance10dCount,
          postMaintenance10dPct:
            breakdownRows.length > 0 ? Math.round((postMaintenance10dCount / breakdownRows.length) * 100) : 0,
          breakdownMttrMinutes,
          breakdownMaxMinutes,
          breakdownEscalatorShutdownCount,
          breakdownEntrapmentCount,
          allEscalatorShutdownCount,
          allEntrapmentCount,
          breakdownUniqueUnitsCount,
          breakdownRecurringUnitsCount
        },
        equipmentStatus,
        monthlySummary,
        dayTypeTotals: {
          weekday: weekdayBreakdownTotal,
          weekend: weekendBreakdownTotal
        },
        unitBreakdownStatus,
        topErrorCodes,
        breakdownWithoutErrorCode,
        recurringBreakdownUnits,
        unitHealthByArea,
        breakdownTypes,
        dailyTrend,
        vendorSummary,
        unitTypeSplit,
        areaDistribution,
        topBreakdownUnits,
        topBreakdownUnitsByType,
        topCategorizedUnits,
        topFindings: {
          Breakdown: serializeFindings('Breakdown'),
          all: serializeFindings('all'),
          Inconvenience: serializeFindings('Inconvenience'),
          Eksternal: serializeFindings('Eksternal')
        },
        topComponents: {
          Breakdown: serializeComponents('Breakdown'),
          all: serializeComponents('all'),
          Inconvenience: serializeComponents('Inconvenience'),
          Eksternal: serializeComponents('Eksternal')
        },
        recentReports
      }
    });
  } catch (err: any) {
    console.error('Category analytics summary error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to load category analytics summary.'
    });
  }
});

// GET /api/category-analytics/reports
router.get('/reports', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      category = 'all',
      search,
      page = '1',
      limit = '25'
    } = req.query;

    const { conditions: baseConditions, params: baseParams } = buildFilterWhere(req.query);

    if (search && typeof search === 'string' && search.trim()) {
      const q = `%${search.trim()}%`;
      baseConditions.push(`(
        t.ticket_number ILIKE ? OR
        u.name ILIKE ? OR
        v.name ILIKE ? OR
        t.finding_category ILIKE ? OR
        t.problem_detail_text ILIKE ? OR
        t.additional_finding ILIKE ? OR
        t.component ILIKE ? OR
        t.reporter_name ILIKE ? OR
        t.categorized_by ILIKE ?
      )`);
      baseParams.push(q, q, q, q, q, q, q, q, q);
    }

    const baseWhere = `WHERE ${baseConditions.join(' AND ')}`;

    // Compute counts across all tabs under current non-category filters
    const countsSql = `
      SELECT
        SUM(CASE WHEN t.coordinator_category IN ('Breakdown', 'Inconvenience', 'Eksternal') THEN 1 ELSE 0 END) as all_categorized,
        SUM(CASE WHEN t.coordinator_category = 'Breakdown' THEN 1 ELSE 0 END) as breakdown_count,
        SUM(CASE WHEN t.coordinator_category = 'Inconvenience' THEN 1 ELSE 0 END) as inconvenience_count,
        SUM(CASE WHEN t.coordinator_category = 'Eksternal' THEN 1 ELSE 0 END) as eksternal_count,
        SUM(CASE WHEN t.coordinator_category IS NULL OR t.coordinator_category = '' THEN 1 ELSE 0 END) as uncategorized_count
      FROM tickets t
      LEFT JOIN vendors v ON t.vendor_id = v.id
      LEFT JOIN units u ON t.unit_id = u.id
      ${baseWhere};
    `;
    const countsRow = await queryOne<any>(countsSql, baseParams);
    const counts = {
      all: Number(countsRow?.all_categorized || 0),
      Breakdown: Number(countsRow?.breakdown_count || 0),
      Inconvenience: Number(countsRow?.inconvenience_count || 0),
      Eksternal: Number(countsRow?.eksternal_count || 0),
      uncategorized: Number(countsRow?.uncategorized_count || 0)
    };

    const listConditions = [...baseConditions];
    const listParams = [...baseParams];

    if (category === 'Breakdown' || category === 'Inconvenience' || category === 'Eksternal') {
      listConditions.push('t.coordinator_category = ?');
      listParams.push(category);
    } else if (category === 'uncategorized') {
      listConditions.push("(t.coordinator_category IS NULL OR t.coordinator_category = '')");
    } else {
      // 'all' = all categorized reports
      listConditions.push("t.coordinator_category IN ('Breakdown', 'Inconvenience', 'Eksternal')");
    }

    const listWhere = `WHERE ${listConditions.join(' AND ')}`;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit as string, 10) || 25));
    const offset = (pageNum - 1) * limitNum;

    const totalRow = await queryOne<{ c: number | string }>(
      `
        SELECT COUNT(*) as c
        FROM tickets t
        LEFT JOIN vendors v ON t.vendor_id = v.id
        LEFT JOIN units u ON t.unit_id = u.id
        ${listWhere};
      `,
      listParams
    );
    const total = Number(totalRow?.c || 0);

    const rows = await queryAll<any>(
      `
        SELECT
          t.id,
          t.ticket_number,
          t.problem_date,
          t.problem_time,
          t.close_date,
          t.close_time,
          t.unit_type,
          t.vendor_id,
          v.name as vendor_name,
          t.unit_id,
          u.name as unit_name,
          u.area as unit_area,
          t.finding_category,
          t.problem_detail_text,
          t.additional_finding,
          t.component,
          t.error_code,
          t.reporter_name,
          t.closed_by,
          t.progress,
          t.status,
          t.approval_status,
          t.approved_by,
          t.approved_at,
          t.is_entrapment,
          t.entrapment_passenger_count,
          t.entrapment_duration,
          t.is_escalator_shutdown,
          t.coordinator_category,
          t.categorized_by,
          t.categorized_at
        FROM tickets t
        LEFT JOIN vendors v ON t.vendor_id = v.id
        LEFT JOIN units u ON t.unit_id = u.id
        ${listWhere}
        ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC
        LIMIT ? OFFSET ?;
      `,
      [...listParams, limitNum, offset]
    );

    const enriched = rows.map((r) => ({
      ...r,
      duration_minutes: calcDurationMinutes(r.problem_date, r.problem_time, r.close_date, r.close_time)
    }));

    res.json({
      success: true,
      data: enriched,
      counts,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  } catch (err: any) {
    console.error('Category analytics reports error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to load categorized reports.'
    });
  }
});

// GET /api/category-analytics/export.xlsx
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
    res.status(401).json({
      success: false,
      message: 'Authentication required to export category reports.'
    });
    return;
  }
  req.user = user;

  try {
    const { category = 'all' } = req.query;
    const { conditions, params } = buildFilterWhere(req.query);

    const catStr = typeof category === 'string' ? category : 'all';
    const exportConditions = [...conditions];
    const exportParams = [...params];

    if (catStr === 'Breakdown' || catStr === 'Inconvenience' || catStr === 'Eksternal') {
      exportConditions.push('t.coordinator_category = ?');
      exportParams.push(catStr);
    } else if (catStr === 'uncategorized') {
      exportConditions.push("(t.coordinator_category IS NULL OR t.coordinator_category = '')");
    } else {
      exportConditions.push("t.coordinator_category IN ('Breakdown', 'Inconvenience', 'Eksternal')");
    }

    const whereClause = `WHERE ${exportConditions.join(' AND ')}`;

    const tickets = await queryAll<any>(
      `
        SELECT
          t.*,
          v.name as vendor_name,
          u.name as unit_name,
          u.area as unit_area
        FROM tickets t
        LEFT JOIN vendors v ON t.vendor_id = v.id
        LEFT JOIN units u ON t.unit_id = u.id
        ${whereClause}
        ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC;
      `,
      exportParams
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Vertikal Transportasi Maintenance Reporting System';
    workbook.created = new Date();

    // Sheet 1: Category Summary
    const summarySheet = workbook.addWorksheet('Category Summary');
    summarySheet.columns = [
      { header: 'Metric / Group', key: 'label', width: 34 },
      { header: 'Total', key: 'total', width: 16 },
      { header: 'Breakdown', key: 'breakdown', width: 16 },
      { header: 'Inconvenience', key: 'inconvenience', width: 16 },
      { header: 'Eksternal', key: 'eksternal', width: 16 },
      { header: 'Notes / Avg Repair Time', key: 'notes', width: 28 }
    ];

    const breakdownList = tickets.filter((t) => t.coordinator_category === 'Breakdown');
    const inconvList = tickets.filter((t) => t.coordinator_category === 'Inconvenience');
    const ekstList = tickets.filter((t) => t.coordinator_category === 'Eksternal');
    const breakdownDurs = breakdownList
      .map((t) => calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time))
      .filter((d): d is number => d !== null);
    const avgBreakdownMttr =
      breakdownDurs.length > 0
        ? Math.round(breakdownDurs.reduce((a, b) => a + b, 0) / breakdownDurs.length)
        : null;

    const sumHeaderRow = summarySheet.getRow(1);
    sumHeaderRow.height = 28;
    sumHeaderRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, name: 'Calibri', size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    const summaryRows = [
      {
        label: 'Export Filter Category',
        total: catStr === 'all' ? 'All Categorized' : catStr === 'uncategorized' ? 'Need Category' : catStr,
        breakdown: breakdownList.length,
        inconvenience: inconvList.length,
        eksternal: ekstList.length,
        notes: `Total Exported: ${tickets.length} reports`
      },
      {
        label: 'Breakdown Operational Impact',
        total: breakdownList.length,
        breakdown: breakdownList.filter((t) => Number(t.is_escalator_shutdown) === 1).length,
        inconvenience: breakdownList.filter((t) => Number(t.is_entrapment) === 1).length,
        eksternal: '-',
        notes: `Avg Repair Time: ${formatDurationLabel(avgBreakdownMttr)} | Col C: Esc Off, Col D: Entrapment`
      }
    ];

    for (const sr of summaryRows) {
      const r = summarySheet.addRow(sr);
      r.height = 22;
      r.eachCell((c) => {
        c.font = { name: 'Calibri', size: 11 };
        c.alignment = { vertical: 'middle' };
        c.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    }

    summarySheet.addRow({});
    const vendorTitleRow = summarySheet.addRow({
      label: 'Breakdown by Vendor',
      total: 'Total',
      breakdown: 'Breakdown',
      inconvenience: 'Inconvenience',
      eksternal: 'Eksternal',
      notes: 'Avg Repair Time'
    });
    vendorTitleRow.height = 24;
    vendorTitleRow.eachCell((c) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      c.font = { bold: true, color: { argb: 'FF991B1B' }, name: 'Calibri', size: 11 };
      c.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    for (const vg of ['VERTEX', 'APEX', 'KINETIX'] as const) {
      const vTickets = tickets.filter((t) => getVendorGroup(t.vendor_name) === vg);
      const vBreak = vTickets.filter((t) => t.coordinator_category === 'Breakdown');
      const vDurs = vBreak
        .map((t) => calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time))
        .filter((d): d is number => d !== null);
      const vAvg = vDurs.length > 0 ? Math.round(vDurs.reduce((a, b) => a + b, 0) / vDurs.length) : null;
      const r = summarySheet.addRow({
        label: vg,
        total: vTickets.length,
        breakdown: vBreak.length,
        inconvenience: vTickets.filter((t) => t.coordinator_category === 'Inconvenience').length,
        eksternal: vTickets.filter((t) => t.coordinator_category === 'Eksternal').length,
        notes: formatDurationLabel(vAvg)
      });
      r.height = 22;
      r.eachCell((c) => {
        c.font = { name: 'Calibri', size: 11 };
        c.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    }

    // Sheet 2: Category Reports Detail
    const detailSheet = workbook.addWorksheet('Category Reports', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    detailSheet.columns = [
      { header: 'No. Tiket', key: 'ticket_number', width: 15 },
      { header: 'Kategori Laporan', key: 'coordinator_category', width: 18 },
      { header: 'Tanggal Kejadian', key: 'problem_date', width: 16 },
      { header: 'Jam Kejadian', key: 'problem_time', width: 13 },
      { header: 'Tanggal Selesai', key: 'close_date', width: 16 },
      { header: 'Jam Selesai', key: 'close_time', width: 13 },
      { header: 'Durasi Perbaikan', key: 'mttr', width: 18 },
      { header: 'Jenis Unit', key: 'unit_type', width: 14 },
      { header: 'Vendor', key: 'vendor_name', width: 14 },
      { header: 'Kode Unit', key: 'unit_name', width: 15 },
      { header: 'Area Mall', key: 'unit_area', width: 15 },
      { header: 'Temuan', key: 'finding_category', width: 30 },
      { header: 'Keterangan Temuan', key: 'additional_finding', width: 30 },
      { header: 'Komponen', key: 'component', width: 20 },
      { header: 'Kode Error', key: 'error_code', width: 15 },
      { header: 'Escalator Off', key: 'is_escalator_shutdown', width: 15 },
      { header: 'Entrapment', key: 'is_entrapment', width: 14 },
      { header: 'Progress Pekerjaan', key: 'progress', width: 40 },
      { header: 'Dikategorikan Oleh', key: 'categorized_by', width: 20 },
      { header: 'Waktu Kategorisasi', key: 'categorized_at', width: 20 }
    ];

    const detailHeader = detailSheet.getRow(1);
    detailHeader.height = 28;
    detailHeader.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, name: 'Calibri', size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    for (const t of tickets) {
      const durMin = calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time);
      const row = detailSheet.addRow({
        ticket_number: sanitizeFormula(t.ticket_number),
        coordinator_category: sanitizeFormula(t.coordinator_category || 'Need Category'),
        problem_date: parseExcelDate(t.problem_date),
        problem_time: sanitizeFormula(t.problem_time || ''),
        close_date: parseExcelDate(t.close_date),
        close_time: sanitizeFormula(t.close_time || ''),
        mttr: formatDurationLabel(durMin),
        unit_type: sanitizeFormula(t.unit_type === 'Eskalator' ? 'Escalator' : t.unit_type),
        vendor_name: sanitizeFormula(formatVendorDisplay(t.vendor_name)),
        unit_name: sanitizeFormula(t.unit_name || '-'),
        unit_area: sanitizeFormula(t.unit_area || '-'),
        finding_category: sanitizeFormula(t.finding_category || t.problem_detail_text || '-'),
        additional_finding: sanitizeFormula(t.additional_finding || '-'),
        component: sanitizeFormula(t.component || 'N/A'),
        error_code: sanitizeFormula(t.error_code || '-'),
        is_escalator_shutdown: isEscalatorType(t.unit_type)
          ? Number(t.is_escalator_shutdown) === 1
            ? 'Yes'
            : Number(t.is_escalator_shutdown) === 0
            ? 'No'
            : '-'
          : '-',
        is_entrapment: !isEscalatorType(t.unit_type)
          ? Number(t.is_entrapment) === 1
            ? 'Yes'
            : 'No'
          : '-',
        progress: sanitizeFormula(t.progress || '-'),
        categorized_by: sanitizeFormula(t.categorized_by || '-'),
        categorized_at: parseExcelDateTimeWIB(t.categorized_at)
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

      for (const dk of ['problem_date', 'close_date']) {
        const dc = row.getCell(dk);
        if (dc && dc.value instanceof Date) {
          dc.numFmt = 'dd mmm yyyy';
          dc.alignment = { vertical: 'middle', horizontal: 'center' };
        }
      }
      const catAtCell = row.getCell('categorized_at');
      if (catAtCell && catAtCell.value instanceof Date) {
        catAtCell.numFmt = 'dd mmm yyyy hh:mm';
        catAtCell.alignment = { vertical: 'middle', horizontal: 'center' };
      }

      const catCell = row.getCell('coordinator_category');
      if (catCell) {
        const catColor =
          t.coordinator_category === 'Breakdown'
            ? 'FFDC2626'
            : t.coordinator_category === 'Inconvenience'
            ? 'FFD97706'
            : t.coordinator_category === 'Eksternal'
            ? 'FF0284C7'
            : 'FF7C3AED';
        catCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: catColor } };
        catCell.alignment = { vertical: 'middle', horizontal: 'center' };
      }

      for (const ck of ['ticket_number', 'problem_time', 'close_time', 'mttr', 'unit_type', 'unit_name', 'is_escalator_shutdown', 'is_entrapment']) {
        const cc = row.getCell(ck);
        if (cc) cc.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    }

    detailSheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: detailSheet.columns.length }
    };

    execute(
      `
        INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, ?, ?, 'EXPORT', 'CATEGORY_EXPORT', NULL, ?, ?, ?);
      `,
      [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        `Export ${tickets.length} categorized reports to Excel (.xlsx) [Category: ${catStr}]`,
        req.ip || '127.0.0.1',
        new Date().toISOString()
      ]
    );

    const dateStr = getWibToday();
    const catSuffix = catStr === 'all' ? 'All_Categories' : catStr;
    const filename = `Report_Category_${catSuffix}_${dateStr}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('Category export error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: 'Failed to export category report Excel.'
      });
    }
  }
});

// ============================================================================
// GET /api/category-analytics/calendar
// 12-Month Breakdown Calendar with Official Indonesian National Public Holidays
// (Excludes Cuti Bersama) + 0-10 Days Post-PM detection + Drill-down Tickets
// ============================================================================
router.get('/calendar', requireAuth, async (req: Request, res: Response) => {
  try {
    const rawYear = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const rawUnitType = typeof req.query.unit_type === 'string' ? req.query.unit_type.trim() : 'ALL';
    const unitTypeFilter: 'ALL' | 'Eskalator' | 'Elevator' =
      rawUnitType === 'Eskalator' || rawUnitType === 'Elevator' ? rawUnitType : 'ALL';

    // Discover available years from Breakdown tickets
    const yearRows = await queryAll<{ yr: string }>(`
      SELECT DISTINCT SUBSTR(TRIM(problem_date), 1, 4) AS yr
      FROM tickets
      WHERE status = 'CLOSE'
        AND approval_status = 'Approved'
        AND coordinator_category = 'Breakdown'
        AND problem_date IS NOT NULL
        AND LENGTH(TRIM(problem_date)) >= 4
      ORDER BY yr DESC;
    `);

    const currentWibYear = parseInt(getWibToday().slice(0, 4), 10) || 2026;
    const yearSet = new Set<number>([currentWibYear, 2026]);
    for (const r of yearRows) {
      const parsed = parseInt(r.yr, 10);
      if (!isNaN(parsed) && parsed >= 2000 && parsed <= 2100) {
        yearSet.add(parsed);
      }
    }
    const availableYears = Array.from(yearSet).sort((a, b) => b - a);

    // Resolve active year (strictly validated 4-digit integer)
    let selectedYear = availableYears[0] || currentWibYear;
    if (/^\d{4}$/.test(rawYear)) {
      const parsedReqYear = parseInt(rawYear, 10);
      if (parsedReqYear >= 2000 && parsedReqYear <= 2100) {
        selectedYear = parsedReqYear;
        if (!availableYears.includes(selectedYear)) {
          availableYears.push(selectedYear);
          availableYears.sort((a, b) => b - a);
        }
      }
    } else if (yearRows.length > 0) {
      const latestDataYear = parseInt(yearRows[0].yr, 10);
      if (!isNaN(latestDataYear) && latestDataYear >= 2000 && latestDataYear <= 2100) {
        selectedYear = latestDataYear;
      }
    }

    const conditions: string[] = [
      "t.status = 'CLOSE'",
      "t.approval_status = 'Approved'",
      "t.coordinator_category = 'Breakdown'",
      't.problem_date LIKE ?'
    ];
    const params: any[] = [`${selectedYear}-%`];

    if (unitTypeFilter !== 'ALL') {
      conditions.push('t.unit_type = ?');
      params.push(unitTypeFilter);
    }

    const breakdownRows = await queryAll<any>(
      `
      SELECT
        t.id,
        t.ticket_number,
        t.problem_date,
        t.problem_time,
        t.close_date,
        t.close_time,
        t.unit_type,
        t.vendor_id,
        t.unit_id,
        t.finding_category,
        t.problem_detail_text,
        t.additional_finding,
        t.progress,
        t.error_code,
        t.component,
        t.last_pm_date,
        t.is_entrapment,
        t.is_escalator_shutdown,
        t.closed_by,
        t.reporter_name,
        v.name AS vendor_name,
        u.name AS unit_name,
        u.area AS unit_area
      FROM tickets t
      LEFT JOIN vendors v ON t.vendor_id = v.id
      LEFT JOIN units u ON t.unit_id = u.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY t.problem_date ASC, t.problem_time ASC, t.id ASC;
      `,
      params
    );

    const approvedPmRows = await queryAll<{ unit_id: number; pm_date: string }>(
      `
      SELECT unit_id, pm_date
      FROM pm_reports
      WHERE approval_status = 'Approved'
        AND pm_date IS NOT NULL
        AND TRIM(pm_date) != ''
        AND pm_date <= ?
      ORDER BY pm_date DESC;
      `,
      [`${selectedYear}-12-31`]
    );

    const pmDatesByUnit = new Map<number, string[]>();
    for (const pm of approvedPmRows) {
      const uid = Number(pm.unit_id);
      const dt = (pm.pm_date || '').trim().slice(0, 10);
      if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) continue;
      if (!pmDatesByUnit.has(uid)) pmDatesByUnit.set(uid, []);
      pmDatesByUnit.get(uid)!.push(dt);
    }

    const computePostPmInfo = (row: any): { isPostPm10d: boolean; daysSincePm: number | null; refPmDate: string | null } => {
      const pDate = (row.problem_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate)) {
        return { isPostPm10d: false, daysSincePm: null, refPmDate: null };
      }
      const pMs = Date.parse(`${pDate}T12:00:00Z`);
      if (isNaN(pMs)) {
        return { isPostPm10d: false, daysSincePm: null, refPmDate: null };
      }

      let refPm = (row.last_pm_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(refPm)) {
        const unitPms = pmDatesByUnit.get(Number(row.unit_id)) || [];
        refPm = unitPms.find((d) => d <= pDate) || '';
      }
      if (!refPm) {
        return { isPostPm10d: false, daysSincePm: null, refPmDate: null };
      }
      const pmMs = Date.parse(`${refPm}T12:00:00Z`);
      if (isNaN(pmMs)) {
        return { isPostPm10d: false, daysSincePm: null, refPmDate: null };
      }
      const diffDays = Math.round((pMs - pmMs) / 86400000);
      return {
        isPostPm10d: diffDays >= 0 && diffDays <= 10,
        daysSincePm: diffDays,
        refPmDate: refPm
      };
    };

    const holidays = getIndonesiaPublicHolidaysForYear(selectedYear);

    const days: Record<
      string,
      {
        date: string;
        dayType: 'weekday' | 'weekend' | 'holiday';
        isWeekendOrHoliday: boolean;
        holidayName: string | null;
        count: number;
        hasPostPm10d: boolean;
        postPm10dCount: number;
        tickets: any[];
      }
    > = {};

    const monthCounts: Record<
      number,
      { total: number; weekday: number; weekendHoliday: number; postPm10d: number }
    > = {};
    for (let m = 1; m <= 12; m++) {
      monthCounts[m] = { total: 0, weekday: 0, weekendHoliday: 0, postPm10d: 0 };
    }

    let totalIncidents = 0;
    let weekdayIncidents = 0;
    let weekendHolidayIncidents = 0;
    let postPm10dIncidents = 0;

    for (const r of breakdownRows) {
      const pDate = (r.problem_date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate)) continue;

      const dayInfo = classifyIndonesiaDay(pDate);
      const pmInfo = computePostPmInfo(r);
      const monthNum = parseInt(pDate.slice(5, 7), 10);

      totalIncidents += 1;
      if (dayInfo.isWeekendOrHoliday) {
        weekendHolidayIncidents += 1;
      } else {
        weekdayIncidents += 1;
      }
      if (pmInfo.isPostPm10d) {
        postPm10dIncidents += 1;
      }

      if (monthCounts[monthNum]) {
        monthCounts[monthNum].total += 1;
        if (dayInfo.isWeekendOrHoliday) {
          monthCounts[monthNum].weekendHoliday += 1;
        } else {
          monthCounts[monthNum].weekday += 1;
        }
        if (pmInfo.isPostPm10d) {
          monthCounts[monthNum].postPm10d += 1;
        }
      }

      if (!days[pDate]) {
        days[pDate] = {
          date: pDate,
          dayType: dayInfo.dayType,
          isWeekendOrHoliday: dayInfo.isWeekendOrHoliday,
          holidayName: dayInfo.holidayName,
          count: 0,
          hasPostPm10d: false,
          postPm10dCount: 0,
          tickets: []
        };
      }

      const dayBucket = days[pDate];
      dayBucket.count += 1;
      if (pmInfo.isPostPm10d) {
        dayBucket.hasPostPm10d = true;
        dayBucket.postPm10dCount += 1;
      }
      dayBucket.tickets.push({
        id: Number(r.id),
        ticket_number: r.ticket_number,
        problem_date: pDate,
        problem_time: r.problem_time || '',
        close_date: r.close_date || null,
        close_time: r.close_time || null,
        unit_id: Number(r.unit_id),
        unit_name: r.unit_name || '-',
        unit_type: r.unit_type,
        unit_area: r.unit_area || null,
        vendor_name: formatVendorDisplay(r.vendor_name),
        finding_category: r.finding_category || r.problem_detail_text || '-',
        problem_detail_text: r.problem_detail_text || r.finding_category || '-',
        additional_finding: r.additional_finding || null,
        progress: r.progress || null,
        error_code: r.error_code || null,
        component: r.component || null,
        last_pm_date: pmInfo.refPmDate,
        is_post_pm_10d: pmInfo.isPostPm10d,
        days_since_pm: pmInfo.daysSincePm,
        is_escalator_shutdown: Number(r.is_escalator_shutdown) === 1 ? 1 : 0,
        is_entrapment: Number(r.is_entrapment) === 1 ? 1 : 0,
        closed_by: r.closed_by || null,
        duration_minutes: calcDurationMinutes(r.problem_date, r.problem_time, r.close_date, r.close_time)
      });
    }

    const activeDays = Object.keys(days).length;
    const weekdayPct =
      totalIncidents > 0 ? Math.round((weekdayIncidents / totalIncidents) * 100) : 0;
    const weekendHolidayPct =
      totalIncidents > 0 ? Math.round((weekendHolidayIncidents / totalIncidents) * 100) : 0;
    const postPm10dPct =
      totalIncidents > 0 ? Math.round((postPm10dIncidents / totalIncidents) * 100) : 0;

    res.json({
      success: true,
      data: {
        year: selectedYear,
        unitType: unitTypeFilter,
        availableYears,
        holidays,
        monthCounts,
        totals: {
          totalIncidents,
          weekdayIncidents,
          weekendHolidayIncidents,
          postPm10dIncidents,
          activeDays,
          weekdayPct,
          weekendHolidayPct,
          postPm10dPct
        },
        days
      }
    });
  } catch (err: any) {
    console.error('Category breakdown calendar error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to load breakdown calendar data.'
    });
  }
});

export default router;
