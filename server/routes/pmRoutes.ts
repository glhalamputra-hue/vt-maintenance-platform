import { Router, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { execute, queryAll, queryOne, transaction } from '../db.js';
import {
  isAdminOrCoordinator,
  requireAdminOrCoordinator,
  requireAuth,
  verifyToken
} from '../middleware/auth.js';
import { syncPmToPartReplacement } from '../services/pmPartSyncService.js';

const router = Router();

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getWIBDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function safeJsonArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)).filter(Boolean) : [];
  } catch {
    return [];
  }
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

function formatVendorName(name?: string | null): string {
  if (!name) return '';
  const up = name.trim().toUpperCase();
  if (up.includes('APEX')) return 'ApexLift';
  if (up.includes('VERTEX')) return 'Vertex';
  if (up.includes('KINETIX')) return 'Kinetix';
  return name.trim();
}

function formatDateDisplay(dateStr?: string | null): string {
  if (!dateStr) return '';
  const match = dateStr.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const y = match[1];
    const m = parseInt(match[2], 10);
    const d = match[3].padStart(2, '0');
    return `${d}-${MONTHS_EN[m - 1] || match[2]}-${y}`;
  }
  return dateStr;
}

function deriveAreaFromUnit(unitName: string, masterArea?: string | null): string {
  if (masterArea && masterArea.trim()) return masterArea.trim();
  const prefix = unitName.trim().toUpperCase().slice(0, 2);
  if (prefix === 'NW' || prefix === 'NL' || prefix === 'NE') return 'North Wing';
  if (prefix === 'SW' || prefix === 'SL' || prefix === 'SE') return 'South Wing';
  if (prefix === 'CA' || prefix === 'CL' || prefix === 'CE') return 'Central Atrium';
  return '-';
}

function computeDurationMinutes(startTime: string, endTime: string): { minutes: number; isOvernight: number } {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) {
    return { minutes: 0, isOvernight: 0 };
  }
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const diff = (endTotal - startTotal + 1440) % 1440;
  return { minutes: diff, isOvernight: endTotal < startTotal ? 1 : 0 };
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

async function generatePmReportNumber(pmDate: string): Promise<string> {
  const cleanDate = pmDate.replace(/-/g, '');
  const prefix = `PM-${cleanDate}-`;
  const existing = await queryAll<{ report_number: string }>(
    'SELECT report_number FROM pm_reports WHERE report_number LIKE ? ORDER BY id DESC LIMIT 100;',
    [`${prefix}%`]
  );
  let maxSeq = 0;
  for (const row of existing) {
    const suffix = row.report_number.replace(prefix, '');
    const num = parseInt(suffix, 10);
    if (!isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

function hydrateReportRow(row: any, activities: any[] = [], findings: any[] = []) {
  return {
    ...row,
    vendor_technicians: safeJsonArray(row.vendor_technicians),
    checklist_items: safeJsonArray(row.checklist_items),
    duration_minutes: Number(row.duration_minutes || 0),
    is_overnight: Number(row.is_overnight || 0),
    activities: activities.map((a) => ({
      id: Number(a.id),
      pm_report_id: Number(a.pm_report_id),
      component_name: a.component_name,
      locations: safeJsonArray(a.locations),
      activities: safeJsonArray(a.activities),
      is_replacement: Number(a.is_replacement) === 1,
      quantity: a.quantity,
      uom: a.uom || 'pcs'
    })),
    findings: findings.map((f) => ({
      id: Number(f.id),
      pm_report_id: Number(f.pm_report_id),
      component_name: f.component_name,
      issue_condition: f.issue_condition,
      location: f.location || ''
    }))
  };
}

// ===================== PM DASHBOARD SUMMARY (MONTHLY CYCLE) =====================
router.get('/summary', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      month: requestedMonth,
      period,
      start_date,
      end_date,
      unit_type = 'ALL',
      vendor_group = 'all'
    } = req.query;

    const todayWib = getWIBDate();
    const [curY, curM, curD] = todayWib.split('-').map(Number);
    const currentMonthStr = `${curY}-${String(curM).padStart(2, '0')}`;

    const monthParam = typeof requestedMonth === 'string' && /^\d{4}-\d{2}$/.test(requestedMonth.trim())
      ? requestedMonth.trim()
      : null;

    // Default to calendar month mode unless a legacy non-monthly period is explicitly requested
    const useMonthlyMode = !!monthParam || !period || period === 'this_month' || period === 'monthly';
    const activeMonth = monthParam || currentMonthStr;
    const [selY, selM] = activeMonth.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(selY, selM, 0)).getUTCDate();
    const monthStart = `${selY}-${String(selM).padStart(2, '0')}-01`;
    const monthEnd = `${selY}-${String(selM).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
    const isCurrentMonth = activeMonth === currentMonthStr;
    const isFutureMonth = activeMonth > currentMonthStr;
    const daysElapsed = isCurrentMonth ? curD : isFutureMonth ? 0 : daysInMonth;
    const daysRemaining = isCurrentMonth ? Math.max(0, daysInMonth - curD) : isFutureMonth ? daysInMonth : 0;

    const conditions: string[] = [];
    const params: any[] = [];

    if (useMonthlyMode) {
      conditions.push('pm.pm_date >= ? AND pm.pm_date <= ?');
      params.push(monthStart, monthEnd);
    } else if (period === 'today') {
      conditions.push('pm.pm_date = ?');
      params.push(todayWib);
    } else if (period === 'week') {
      const weekAgo = new Date(Date.UTC(curY, curM - 1, curD - 6, 12, 0, 0)).toISOString().split('T')[0];
      conditions.push('pm.pm_date >= ? AND pm.pm_date <= ?');
      params.push(weekAgo, todayWib);
    } else if (period === 'month') {
      const monthAgo = new Date(Date.UTC(curY, curM - 1, curD - 29, 12, 0, 0)).toISOString().split('T')[0];
      conditions.push('pm.pm_date >= ? AND pm.pm_date <= ?');
      params.push(monthAgo, todayWib);
    } else if (period === 'custom') {
      if (start_date) {
        conditions.push('pm.pm_date >= ?');
        params.push(String(start_date));
      }
      if (end_date) {
        conditions.push('pm.pm_date <= ?');
        params.push(String(end_date));
      }
    }

    if (unit_type === 'Eskalator' || unit_type === 'Elevator') {
      conditions.push('pm.unit_type = ?');
      params.push(unit_type);
    }

    if (vendor_group && vendor_group !== 'all') {
      const vc = getVendorGroupCondition(String(vendor_group), params);
      if (vc) conditions.push(vc);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Fetch reports for selected month/period
    const reports = await queryAll<any>(
      `SELECT
         pm.*,
         v.name as vendor_name,
         u.name as unit_name,
         COALESCE(NULLIF(pm.area, ''), u.area) as resolved_area,
         pr.id as linked_part_replacement_id,
         pr.report_number as linked_part_report_number
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       LEFT JOIN units u ON pm.unit_id = u.id
       LEFT JOIN part_replacements pr ON pr.source_pm_id = pm.id
       ${whereClause}
       ORDER BY pm.pm_date DESC, pm.id DESC;`,
      params
    );

    // 2. Fetch full active fleet matching unit_type & vendor_group
    const fleetConditions: string[] = ['u.is_active = 1'];
    const fleetParams: any[] = [];
    if (unit_type === 'Eskalator' || unit_type === 'Elevator') {
      fleetConditions.push('u.unit_type = ?');
      fleetParams.push(unit_type);
    }
    if (vendor_group && vendor_group !== 'all') {
      const vc = getVendorGroupCondition(String(vendor_group), fleetParams);
      if (vc) fleetConditions.push(vc);
    }
    const activeFleetUnits = await queryAll<any>(
      `SELECT
         u.id,
         u.name,
         u.unit_type,
         u.area,
         u.vendor_id,
         v.name as vendor_name
       FROM units u
       JOIN vendors v ON u.vendor_id = v.id
       WHERE ${fleetConditions.join(' AND ')}
       ORDER BY u.unit_type ASC, u.name ASC;`,
      fleetParams
    );
    const totalFleetUnits = activeFleetUnits.length;

    // 3. Fetch available archived months for Month Recall dropdown (scoped by unit_type & vendor_group)
    const archiveConds: string[] = [];
    const archiveParams: any[] = [];
    if (unit_type === 'Eskalator' || unit_type === 'Elevator') {
      archiveConds.push('pm.unit_type = ?');
      archiveParams.push(unit_type);
    }
    if (vendor_group && vendor_group !== 'all') {
      const vc = getVendorGroupCondition(String(vendor_group), archiveParams);
      if (vc) archiveConds.push(vc);
    }
    const archiveWhere = archiveConds.length > 0 ? `WHERE ${archiveConds.join(' AND ')}` : '';
    const archiveRows = await queryAll<any>(
      `SELECT
         SUBSTR(pm.pm_date, 1, 7) as ym,
         COUNT(*) as total_reports,
         COUNT(DISTINCT CASE WHEN pm.approval_status = 'Approved' THEN pm.unit_id END) as approved_units,
         COUNT(DISTINCT CASE WHEN pm.approval_status != 'Rejected' THEN pm.unit_id END) as covered_units
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       ${archiveWhere}
       GROUP BY SUBSTR(pm.pm_date, 1, 7)
       ORDER BY ym DESC;`,
      archiveParams
    );

    const availableMonthsMap = new Map<
      string,
      { month: string; total_reports: number; approved_units: number; covered_units: number }
    >();
    // Always include current month and selected month
    availableMonthsMap.set(currentMonthStr, {
      month: currentMonthStr,
      total_reports: 0,
      approved_units: 0,
      covered_units: 0
    });
    availableMonthsMap.set(activeMonth, {
      month: activeMonth,
      total_reports: 0,
      approved_units: 0,
      covered_units: 0
    });
    for (const ar of archiveRows) {
      const ym = String(ar.ym || '').trim();
      if (/^\d{4}-\d{2}$/.test(ym)) {
        availableMonthsMap.set(ym, {
          month: ym,
          total_reports: Number(ar.total_reports || 0),
          approved_units: Number(ar.approved_units || 0),
          covered_units: Number(ar.covered_units || 0)
        });
      }
    }
    const availableMonths = Array.from(availableMonthsMap.values()).sort((a, b) =>
      b.month.localeCompare(a.month)
    );

    // 4. Hydrate activities & findings for selected month reports
    const reportIds = reports.map((r) => Number(r.id)).filter((id) => Number.isInteger(id) && id > 0);
    let allActivities: any[] = [];
    let allFindings: any[] = [];

    if (reportIds.length > 0) {
      const ph = reportIds.map(() => '?').join(', ');
      allActivities = await queryAll<any>(
        `SELECT * FROM pm_activities WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`,
        reportIds
      );
      allFindings = await queryAll<any>(
        `SELECT * FROM pm_findings WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`,
        reportIds
      );
    }

    const actsByReport = new Map<number, any[]>();
    for (const a of allActivities) {
      const rid = Number(a.pm_report_id);
      const list = actsByReport.get(rid) || [];
      list.push(a);
      actsByReport.set(rid, list);
    }
    const findsByReport = new Map<number, any[]>();
    for (const f of allFindings) {
      const rid = Number(f.pm_report_id);
      const list = findsByReport.get(rid) || [];
      list.push(f);
      findsByReport.set(rid, list);
    }

    let approvedReports = 0;
    let pendingApprovalCount = 0;
    let rejectedReports = 0;
    let escalatorReports = 0;
    let elevatorReports = 0;
    let totalDurationMinutes = 0;
    let durationCount = 0;
    let reportsWithFindings = 0;
    let reportsWithParts = 0;
    let totalPartsItems = 0;
    let outstandingCount = 0;

    // Group non-rejected reports per unit for accurate monthly unit completion & duplicate detection
    const nonRejectedReportsByUnit = new Map<number, any[]>();

    const trendMap = new Map<string, { date: string; total: number; escalator: number; elevator: number }>();
    const pmTypeMap = new Map<string, { pm_type: string; unit_type: 'Eskalator' | 'Elevator'; count: number }>();
    const areaMap = new Map<string, { area: string; total: number; escalator: number; elevator: number }>();
    const vendorMap = new Map<
      string,
      { vendor_group: string; total: number; escalator: number; elevator: number; durSum: number; durCnt: number; findings: number }
    >();
    const findingFreqMap = new Map<string, { component_name: string; issue_condition: string; count: number }>();
    const outstandingWatchlist: any[] = [];

    for (const r of reports) {
      const rid = Number(r.id);
      const uid = Number(r.unit_id);
      const rActs = actsByReport.get(rid) || [];
      const rFinds = findsByReport.get(rid) || [];
      const rParts = rActs.filter((a) => Number(a.is_replacement) === 1);

      if (r.approval_status === 'Approved') approvedReports++;
      else if (r.approval_status === 'Rejected') rejectedReports++;
      else pendingApprovalCount++;

      if (r.approval_status !== 'Rejected' && uid > 0) {
        const list = nonRejectedReportsByUnit.get(uid) || [];
        list.push(r);
        nonRejectedReportsByUnit.set(uid, list);
      }

      const isEsc = r.unit_type === 'Eskalator';
      if (isEsc) escalatorReports++;
      else elevatorReports++;

      const dur = Number(r.duration_minutes || 0);
      if (dur > 0) {
        totalDurationMinutes += dur;
        durationCount++;
      }

      if (r.finding_status === 'yes' || rFinds.length > 0) reportsWithFindings++;
      if (rParts.length > 0) {
        reportsWithParts++;
        totalPartsItems += rParts.length;
      }

      const outText = typeof r.outstanding === 'string' ? r.outstanding.trim() : '';
      if (outText && outText !== '-') {
        outstandingCount++;
        if (outstandingWatchlist.length < 10) {
          outstandingWatchlist.push({
            id: rid,
            report_number: r.report_number,
            pm_date: r.pm_date,
            unit_name: r.unit_name || '-',
            unit_type: isEsc ? 'Eskalator' : 'Elevator',
            vendor_name: r.vendor_name || '-',
            area: r.resolved_area || null,
            pm_type: r.pm_type,
            outstanding: outText,
            approval_status: r.approval_status
          });
        }
      }

      // Daily trend
      const dateKey = String(r.pm_date || '').slice(0, 10);
      if (dateKey) {
        const t = trendMap.get(dateKey) || { date: dateKey, total: 0, escalator: 0, elevator: 0 };
        t.total++;
        if (isEsc) t.escalator++;
        else t.elevator++;
        trendMap.set(dateKey, t);
      }

      // PM Type split
      const ptKey = `${r.unit_type}__${r.pm_type}`;
      const pt = pmTypeMap.get(ptKey) || {
        pm_type: String(r.pm_type || '-'),
        unit_type: isEsc ? 'Eskalator' : 'Elevator',
        count: 0
      };
      pt.count++;
      pmTypeMap.set(ptKey, pt);

      // Area split
      const areaKey = (r.resolved_area && String(r.resolved_area).trim()) || 'Other';
      const ar = areaMap.get(areaKey) || { area: areaKey, total: 0, escalator: 0, elevator: 0 };
      ar.total++;
      if (isEsc) ar.escalator++;
      else ar.elevator++;
      areaMap.set(areaKey, ar);

      // Vendor split
      const vg = formatVendorName(r.vendor_name) || 'Other';
      const vd = vendorMap.get(vg) || {
        vendor_group: vg,
        total: 0,
        escalator: 0,
        elevator: 0,
        durSum: 0,
        durCnt: 0,
        findings: 0
      };
      vd.total++;
      if (isEsc) vd.escalator++;
      else vd.elevator++;
      if (dur > 0) {
        vd.durSum += dur;
        vd.durCnt++;
      }
      vd.findings += rFinds.length;
      vendorMap.set(vg, vd);

      // Findings frequency
      for (const f of rFinds) {
        const comp = String(f.component_name || '').trim();
        const cond = String(f.issue_condition || '').trim();
        if (!comp) continue;
        const fKey = `${comp.toLowerCase()}__${cond.toLowerCase()}`;
        const existing = findingFreqMap.get(fKey) || {
          component_name: comp,
          issue_condition: cond,
          count: 0
        };
        existing.count++;
        findingFreqMap.set(fKey, existing);
      }
    }

    // 5. Compute separated Monthly Fleet Tracker (Approved vs Pending Approval vs Belum PM) + Area & Vendor coverage
    let approvedUnitsCount = 0;
    let pendingOnlyUnitsCount = 0;
    let remainingUnitsCount = 0;
    let duplicateUnitsCount = 0;
    let approvedEscUnits = 0;
    let approvedElvUnits = 0;
    let remainingEscUnits = 0;
    let remainingElvUnits = 0;

    const remainingUnits: any[] = [];
    const completedUnits: any[] = [];

    const areaCovMap = new Map<
      string,
      { area: string; total_fleet: number; approved_units: number; pending_units: number; remaining_units: number }
    >();
    const vendorCovMap = new Map<
      string,
      {
        vendor_group: string;
        total_fleet: number;
        approved_units: number;
        pending_units: number;
        remaining_units: number;
        total_reports: number;
        avg_duration: number | null;
        findings: number;
      }
    >();

    for (const u of activeFleetUnits) {
      const uid = Number(u.id);
      const uArea = deriveAreaFromUnit(u.name, u.area);
      const uVendorGroup = formatVendorName(u.vendor_name) || 'Other';
      const uType: 'Eskalator' | 'Elevator' = u.unit_type === 'Elevator' ? 'Elevator' : 'Eskalator';
      const unitReports = nonRejectedReportsByUnit.get(uid) || [];

      const areaCov = areaCovMap.get(uArea) || {
        area: uArea,
        total_fleet: 0,
        approved_units: 0,
        pending_units: 0,
        remaining_units: 0
      };
      areaCov.total_fleet++;

      const vStats = vendorMap.get(uVendorGroup);
      const vendorCov = vendorCovMap.get(uVendorGroup) || {
        vendor_group: uVendorGroup,
        total_fleet: 0,
        approved_units: 0,
        pending_units: 0,
        remaining_units: 0,
        total_reports: vStats?.total || 0,
        avg_duration: vStats && vStats.durCnt > 0 ? Math.round(vStats.durSum / vStats.durCnt) : null,
        findings: vStats?.findings || 0
      };
      vendorCov.total_fleet++;

      if (unitReports.length === 0) {
        remainingUnitsCount++;
        if (uType === 'Eskalator') remainingEscUnits++;
        else remainingElvUnits++;
        areaCov.remaining_units++;
        vendorCov.remaining_units++;

        remainingUnits.push({
          unit_id: uid,
          unit_name: u.name,
          unit_type: uType,
          area: uArea,
          vendor_id: Number(u.vendor_id),
          vendor_name: u.vendor_name
        });
      } else {
        const hasApproved = unitReports.some((r) => r.approval_status === 'Approved');
        const monthlyStatus: 'Approved' | 'Pending Approval' = hasApproved
          ? 'Approved'
          : 'Pending Approval';
        // Pick primary report (latest Approved if any, else latest Pending)
        const primary =
          unitReports.find((r) => r.approval_status === 'Approved') || unitReports[0];

        if (monthlyStatus === 'Approved') {
          approvedUnitsCount++;
          if (uType === 'Eskalator') approvedEscUnits++;
          else approvedElvUnits++;
          areaCov.approved_units++;
          vendorCov.approved_units++;
        } else {
          pendingOnlyUnitsCount++;
          areaCov.pending_units++;
          vendorCov.pending_units++;
        }

        if (unitReports.length > 1) {
          duplicateUnitsCount++;
        }

        const primaryFinds = findsByReport.get(Number(primary.id)) || [];
        const primaryActs = actsByReport.get(Number(primary.id)) || [];
        const primaryRepl = primaryActs.filter((a) => Number(a.is_replacement) === 1).length;

        completedUnits.push({
          unit_id: uid,
          unit_name: u.name,
          unit_type: uType,
          area: uArea,
          vendor_id: Number(u.vendor_id),
          vendor_name: u.vendor_name,
          monthly_status: monthlyStatus,
          report_count: unitReports.length,
          latest_report_id: Number(primary.id),
          latest_report_number: primary.report_number,
          latest_pm_date: primary.pm_date,
          latest_pm_type: primary.pm_type,
          duration_minutes: Number(primary.duration_minutes || 0),
          pic_gi_1: primary.pic_gi_1,
          finding_count: primaryFinds.length,
          replacement_count: primaryRepl,
          whatsapp_text: primary.whatsapp_text || ''
        });
      }

      areaCovMap.set(uArea, areaCov);
      vendorCovMap.set(uVendorGroup, vendorCov);
    }

    // Sort completedUnits by latest PM date desc, then unit name
    completedUnits.sort((a, b) => {
      const cmp = String(b.latest_pm_date || '').localeCompare(String(a.latest_pm_date || ''));
      return cmp !== 0 ? cmp : a.unit_name.localeCompare(b.unit_name);
    });

    const dailyTrend = Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const pmTypeDistribution = Array.from(pmTypeMap.values()).sort((a, b) => b.count - a.count);
    const areaDistribution = Array.from(areaMap.values()).sort((a, b) => b.total - a.total);
    const vendorSummary = Array.from(vendorMap.values())
      .map((v) => ({
        vendor_group: v.vendor_group,
        total: v.total,
        escalator: v.escalator,
        elevator: v.elevator,
        avg_duration: v.durCnt > 0 ? Math.round(v.durSum / v.durCnt) : null,
        findings: v.findings
      }))
      .sort((a, b) => b.total - a.total);

    const areaCoverage = Array.from(areaCovMap.values()).sort((a, b) => b.total_fleet - a.total_fleet);
    const vendorCoverage = Array.from(vendorCovMap.values()).sort((a, b) => b.total_fleet - a.total_fleet);

    const topFindings = Array.from(findingFreqMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const recentReports = reports.slice(0, 8).map((r) => {
      const rid = Number(r.id);
      const rActs = actsByReport.get(rid) || [];
      const rFinds = findsByReport.get(rid) || [];
      return {
        ...hydrateReportRow({ ...r, area: r.resolved_area }, rActs, rFinds),
        activity_count: rActs.length,
        finding_count: rFinds.length,
        replacement_count: rActs.filter((a) => Number(a.is_replacement) === 1).length
      };
    });

    const uniqueUnitsCovered = approvedUnitsCount + pendingOnlyUnitsCount;
    const coveragePct =
      totalFleetUnits > 0
        ? Math.min(100, Math.round((uniqueUnitsCovered / totalFleetUnits) * 1000) / 10)
        : 0;
    const approvedCoveragePct =
      totalFleetUnits > 0
        ? Math.min(100, Math.round((approvedUnitsCount / totalFleetUnits) * 1000) / 10)
        : 0;
    const recommendedDailyPace =
      remainingUnitsCount > 0 && daysRemaining > 0
        ? Math.ceil((remainingUnitsCount / daysRemaining) * 10) / 10
        : remainingUnitsCount > 0 && isCurrentMonth
        ? remainingUnitsCount
        : 0;

    res.json({
      success: true,
      data: {
        monthMeta: {
          month: activeMonth,
          currentMonth: currentMonthStr,
          isCurrentMonth,
          daysInMonth,
          daysElapsed,
          daysRemaining,
          recommendedDailyPace
        },
        availableMonths,
        kpis: {
          totalReports: reports.length,
          approvedReports,
          pendingApprovalCount,
          rejectedReports,
          escalatorReports,
          elevatorReports,
          uniqueUnitsCovered,
          approvedUnitsCount,
          pendingOnlyUnitsCount,
          remainingUnitsCount,
          duplicateUnitsCount,
          approvedEscUnits,
          approvedElvUnits,
          remainingEscUnits,
          remainingElvUnits,
          totalFleetUnits,
          coveragePct,
          approvedCoveragePct,
          avgDurationMinutes: durationCount > 0 ? Math.round(totalDurationMinutes / durationCount) : null,
          totalDurationMinutes,
          reportsWithFindings,
          totalFindingsCount: allFindings.length,
          reportsWithParts,
          totalPartsItems,
          outstandingCount
        },
        unitTracker: {
          remainingUnits,
          completedUnits
        },
        areaCoverage,
        vendorCoverage,
        dailyTrend,
        pmTypeDistribution,
        areaDistribution,
        vendorSummary,
        topFindings,
        outstandingWatchlist,
        recentReports
      }
    });
  } catch (err: any) {
    console.error('PM summary error:', err);
    res.status(500).json({ success: false, message: 'Failed to load Preventive Maintenance dashboard summary.' });
  }
});

// ===================== PM SCHEDULE HELPERS =====================
function pmDiffCalendarDays(startIso?: string | null, endIso?: string | null): number | null {
  if (!startIso || !endIso) return null;
  const a = startIso.trim().slice(0, 10);
  const b = endIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) return null;
  const t1 = Date.parse(`${a}T00:00:00Z`);
  const t2 = Date.parse(`${b}T00:00:00Z`);
  if (isNaN(t1) || isNaN(t2)) return null;
  return Math.round((t2 - t1) / 86400000);
}

function pmDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getPmToleranceSpec(vendorName: string, unitType: string): {
  toleranceDays: number;
  toleranceMode: 'symmetric' | 'late_only';
  toleranceLabel: string;
} {
  const isEsc = (unitType || '').toLowerCase().includes('esk') || (unitType || '').toLowerCase().includes('esc');
  const vUp = (vendorName || '').toUpperCase();
  if (isEsc && vUp.includes('KINETIX')) {
    return { toleranceDays: 5, toleranceMode: 'symmetric', toleranceLabel: '±5d' };
  }
  return { toleranceDays: 7, toleranceMode: 'late_only', toleranceLabel: '≤+7d' };
}

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (y < 2020 || y > 2035 || m < 1 || m > 12) return false;
  return d >= 1 && d <= pmDaysInMonth(y, m);
}

// ===================== LIST MONTHLY PM SCHEDULES WITH LIVE COMPLIANCE =====================
router.get('/schedules', requireAuth, async (req: Request, res: Response) => {
  try {
    const todayIso = getWIBDate();
    const rawMonth = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month.trim())
      ? req.query.month.trim()
      : todayIso.slice(0, 7);
    const [year, monthNum] = rawMonth.split('-').map(Number);
    if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
      res.status(400).json({ success: false, message: 'Invalid month format. Expected YYYY-MM.' });
      return;
    }

    const unitTypeFilter = typeof req.query.unit_type === 'string' ? req.query.unit_type.trim() : '';
    const vendorGroupFilter = typeof req.query.vendor_group === 'string' ? req.query.vendor_group.trim() : '';
    const unitIdFilter = req.query.unit_id ? parseInt(String(req.query.unit_id), 10) : null;

    const unitConds = ['u.is_active = 1'];
    const unitParams: any[] = [];
    if (unitTypeFilter === 'Elevator' || unitTypeFilter === 'Eskalator') {
      unitConds.push('u.unit_type = ?');
      unitParams.push(unitTypeFilter);
    }
    if (vendorGroupFilter && vendorGroupFilter !== 'all') {
      const vgCond = getVendorGroupCondition(vendorGroupFilter, unitParams);
      if (vgCond) unitConds.push(vgCond);
    }
    if (unitIdFilter && Number.isInteger(unitIdFilter) && unitIdFilter > 0) {
      unitConds.push('u.id = ?');
      unitParams.push(unitIdFilter);
    }

    // Window for matching cross-month PM reports (±15 days around selected month)
    const winStartDate = new Date(Date.UTC(year, monthNum - 1, 1 - 15));
    const winEndDate = new Date(Date.UTC(year, monthNum, 15));
    const winStartIso = winStartDate.toISOString().slice(0, 10);
    const winEndIso = winEndDate.toISOString().slice(0, 10);

    const [activeUnits, schedules, pmRows] = await Promise.all([
      queryAll<any>(
        `SELECT u.id, u.name, u.unit_type, u.area, u.vendor_id, v.name as vendor_name
         FROM units u
         JOIN vendors v ON u.vendor_id = v.id
         WHERE ${unitConds.join(' AND ')}
         ORDER BY u.unit_type ASC, v.name ASC, u.name ASC;`,
        unitParams
      ),
      queryAll<any>(
        `SELECT id, unit_id, vendor_id, unit_type, period_year, period_month, planned_date,
                pm_type, is_excluded, exclusion_reason, notes, created_by, updated_by, updated_at
         FROM pm_schedules
         WHERE period_year = ? AND period_month = ?;`,
        [year, monthNum]
      ),
      queryAll<any>(
        `SELECT id, report_number, unit_id, pm_date, pm_type, approval_status
         FROM pm_reports
         WHERE pm_date >= ? AND pm_date <= ? AND approval_status != 'Rejected'
         ORDER BY pm_date ASC, id ASC;`,
        [winStartIso, winEndIso]
      )
    ]);

    const scheduleByUnit = new Map<number, any>();
    for (const s of schedules) {
      scheduleByUnit.set(Number(s.unit_id), s);
    }

    const pmsByUnit = new Map<number, any[]>();
    for (const p of pmRows) {
      const uid = Number(p.unit_id);
      if (!pmsByUnit.has(uid)) pmsByUnit.set(uid, []);
      pmsByUnit.get(uid)!.push(p);
    }

    let scheduledCount = 0;
    let unscheduledCount = 0;
    let onTimeCount = 0;
    let lateCount = 0;
    let missedCount = 0;
    let upcomingCount = 0;
    let excludedCount = 0;

    const items = activeUnits.map((u) => {
      const uid = Number(u.id);
      const sched = scheduleByUnit.get(uid) || null;
      const unitPms = pmsByUnit.get(uid) || [];
      const approvedPms = unitPms.filter((p) => p.approval_status === 'Approved');
      const pendingPms = unitPms.filter((p) => p.approval_status === 'Pending Approval');
      const tol = getPmToleranceSpec(u.vendor_name, u.unit_type);

      // Find best matching PM report:
      // - If scheduled, prefer closest Approved PM within ±15 days (or same month)
      // - If unscheduled, pick Approved PM in exact selected month (if any)
      let matchedApproved: any = null;
      if (sched) {
        let bestAbs = Infinity;
        for (const p of approvedPms) {
          const d = pmDiffCalendarDays(sched.planned_date, p.pm_date);
          if (d === null) continue;
          const sameMonth = String(p.pm_date).slice(0, 7) === rawMonth;
          if (sameMonth || Math.abs(d) <= 15) {
            if (Math.abs(d) < bestAbs) {
              bestAbs = Math.abs(d);
              matchedApproved = p;
            }
          }
        }
      } else {
        matchedApproved = approvedPms.find((p) => String(p.pm_date).slice(0, 7) === rawMonth) || null;
      }

      const matchedPending = !matchedApproved
        ? pendingPms.find((p) => {
            if (String(p.pm_date).slice(0, 7) === rawMonth) return true;
            if (sched) {
              const d = pmDiffCalendarDays(sched.planned_date, p.pm_date);
              return d !== null && Math.abs(d) <= 15;
            }
            return false;
          }) || null
        : null;

      const deltaDays = sched && matchedApproved
        ? pmDiffCalendarDays(sched.planned_date, matchedApproved.pm_date)
        : null;

      let complianceStatus: 'Unscheduled' | 'Excluded' | 'On Time' | 'Late' | 'Missed' | 'Upcoming' = 'Unscheduled';
      if (!sched) {
        unscheduledCount++;
        complianceStatus = 'Unscheduled';
      } else if (Number(sched.is_excluded) === 1) {
        scheduledCount++;
        excludedCount++;
        complianceStatus = 'Excluded';
      } else {
        scheduledCount++;
        if (matchedApproved && deltaDays !== null) {
          const within =
            tol.toleranceMode === 'symmetric'
              ? Math.abs(deltaDays) <= tol.toleranceDays
              : deltaDays <= tol.toleranceDays;
          if (within) {
            onTimeCount++;
            complianceStatus = 'On Time';
          } else {
            lateCount++;
            complianceStatus = 'Late';
          }
        } else {
          const pastDays = pmDiffCalendarDays(sched.planned_date, todayIso);
          if (pastDays !== null && pastDays > tol.toleranceDays) {
            missedCount++;
            complianceStatus = 'Missed';
          } else {
            upcomingCount++;
            complianceStatus = 'Upcoming';
          }
        }
      }

      return {
        unit_id: uid,
        unit_name: u.name,
        unit_type: u.unit_type,
        area: deriveAreaFromUnit(u.name, u.area),
        vendor_id: Number(u.vendor_id),
        vendor_name: formatVendorName(u.vendor_name),
        raw_vendor_name: u.vendor_name,
        tolerance_days: tol.toleranceDays,
        tolerance_mode: tol.toleranceMode,
        tolerance_label: tol.toleranceLabel,
        schedule_id: sched ? Number(sched.id) : null,
        planned_date: sched ? sched.planned_date : null,
        pm_type: sched ? sched.pm_type : null,
        is_excluded: sched ? Number(sched.is_excluded) === 1 : false,
        exclusion_reason: sched ? sched.exclusion_reason : null,
        notes: sched ? sched.notes : null,
        updated_by: sched ? sched.updated_by || sched.created_by : null,
        updated_at: sched ? sched.updated_at : null,
        actual_pm_date: matchedApproved ? matchedApproved.pm_date : null,
        actual_report_id: matchedApproved ? Number(matchedApproved.id) : null,
        actual_report_number: matchedApproved ? matchedApproved.report_number : null,
        pending_pm_date: matchedPending ? matchedPending.pm_date : null,
        pending_report_id: matchedPending ? Number(matchedPending.id) : null,
        pending_report_number: matchedPending ? matchedPending.report_number : null,
        delta_days: deltaDays,
        compliance_status: complianceStatus
      };
    });

    const evaluatedTotal = onTimeCount + lateCount + missedCount;
    const complianceRate = evaluatedTotal > 0 ? Number(((onTimeCount / evaluatedTotal) * 100).toFixed(1)) : null;

    res.json({
      success: true,
      data: {
        month: rawMonth,
        year,
        monthNum,
        todayIso,
        summary: {
          totalUnits: items.length,
          scheduledCount,
          unscheduledCount,
          onTimeCount,
          lateCount,
          missedCount,
          upcomingCount,
          excludedCount,
          evaluatedTotal,
          complianceRate
        },
        items
      }
    });
  } catch (err: any) {
    console.error('List PM schedules error:', err);
    res.status(500).json({ success: false, message: 'Failed to load PM schedules.' });
  }
});

// ===================== UPSERT SINGLE OR BATCH PM SCHEDULES =====================
router.post('/schedules/upsert', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [req.body];
    if (rawItems.length === 0 || rawItems.length > 500) {
      res.status(400).json({ success: false, message: 'Provide between 1 and 500 schedule items.' });
      return;
    }

    const now = new Date().toISOString();
    const actor = req.user!.name;

    // Validate all inputs before mutating
    const validated: Array<{
      unitId: number;
      vendorId: number;
      unitType: string;
      periodYear: number;
      periodMonth: number;
      plannedDate: string;
      pmType: string | null;
      isExcluded: number;
      exclusionReason: string | null;
      notes: string | null;
    }> = [];

    const unitIds = Array.from(
      new Set(
        rawItems
          .map((it: any) => parseInt(String(it?.unit_id || ''), 10))
          .filter((n: number) => Number.isInteger(n) && n > 0)
      )
    );
    if (unitIds.length === 0) {
      res.status(400).json({ success: false, message: 'Valid unit_id is required.' });
      return;
    }

    const placeholders = unitIds.map(() => '?').join(',');
    const unitRows = await queryAll<any>(
      `SELECT id, vendor_id, unit_type, name FROM units WHERE id IN (${placeholders});`,
      unitIds
    );
    const unitMap = new Map<number, any>(unitRows.map((u) => [Number(u.id), u]));

    for (const it of rawItems) {
      const unitId = parseInt(String(it?.unit_id || ''), 10);
      const unitRow = unitMap.get(unitId);
      if (!unitRow) {
        res.status(400).json({ success: false, message: `Unit ID ${unitId} not found.` });
        return;
      }

      const plannedDate = typeof it?.planned_date === 'string' ? it.planned_date.trim().slice(0, 10) : '';
      if (!isValidIsoDate(plannedDate)) {
        res.status(400).json({ success: false, message: `Invalid planned_date for unit ${unitRow.name}. Expected YYYY-MM-DD.` });
        return;
      }

      const periodYear = it?.period_year !== undefined
        ? parseInt(String(it.period_year), 10)
        : Number(plannedDate.slice(0, 4));
      const periodMonth = it?.period_month !== undefined
        ? parseInt(String(it.period_month), 10)
        : Number(plannedDate.slice(5, 7));

      if (!Number.isInteger(periodYear) || periodYear < 2020 || periodYear > 2035 || !Number.isInteger(periodMonth) || periodMonth < 1 || periodMonth > 12) {
        res.status(400).json({ success: false, message: 'Invalid period_year or period_month.' });
        return;
      }

      const isExcluded = it?.is_excluded === true || Number(it?.is_excluded) === 1 ? 1 : 0;
      const exclusionReason =
        isExcluded === 1 && typeof it?.exclusion_reason === 'string' && it.exclusion_reason.trim()
          ? it.exclusion_reason.trim().slice(0, 300)
          : null;
      const pmType =
        typeof it?.pm_type === 'string' && it.pm_type.trim() ? it.pm_type.trim().slice(0, 100) : null;
      const notes =
        typeof it?.notes === 'string' && it.notes.trim() ? it.notes.trim().slice(0, 500) : null;

      validated.push({
        unitId,
        vendorId: Number(unitRow.vendor_id),
        unitType: unitRow.unit_type,
        periodYear,
        periodMonth,
        plannedDate,
        pmType,
        isExcluded,
        exclusionReason,
        notes
      });
    }

    await transaction(async () => {
      for (const item of validated) {
        await execute(
          `INSERT INTO pm_schedules (
             unit_id, vendor_id, unit_type, period_year, period_month,
             planned_date, pm_type, is_excluded, exclusion_reason, notes,
             created_by, updated_by, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (unit_id, period_year, period_month) DO UPDATE SET
             vendor_id = EXCLUDED.vendor_id,
             unit_type = EXCLUDED.unit_type,
             planned_date = EXCLUDED.planned_date,
             pm_type = EXCLUDED.pm_type,
             is_excluded = EXCLUDED.is_excluded,
             exclusion_reason = EXCLUDED.exclusion_reason,
             notes = EXCLUDED.notes,
             updated_by = EXCLUDED.updated_by,
             updated_at = EXCLUDED.updated_at;`,
          [
            item.unitId,
            item.vendorId,
            item.unitType,
            item.periodYear,
            item.periodMonth,
            item.plannedDate,
            item.pmType,
            item.isExcluded,
            item.exclusionReason,
            item.notes,
            actor,
            actor,
            now,
            now
          ]
        );
      }

      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PM_SCHEDULE_UPSERT', 'PM_SCHEDULE', ?, ?, ?, ?);`,
        [
          req.user!.id,
          actor,
          req.user!.role,
          `${validated[0].periodYear}-${String(validated[0].periodMonth).padStart(2, '0')}`,
          `Saved ${validated.length} PM schedule item(s) for ${validated[0].periodYear}-${String(validated[0].periodMonth).padStart(2, '0')}`,
          req.ip || '127.0.0.1',
          now
        ]
      );
    });

    res.json({
      success: true,
      savedCount: validated.length,
      message: `${validated.length} jadwal rencana PM berhasil disimpan.`
    });
  } catch (err: any) {
    console.error('Upsert PM schedules error:', err);
    res.status(500).json({ success: false, message: 'Failed to save PM schedule.' });
  }
});

// ===================== COPY PM SCHEDULES FROM PREVIOUS MONTH =====================
router.post('/schedules/copy-previous', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const targetMonth = typeof req.body?.target_month === 'string' ? req.body.target_month.trim() : '';
    if (!/^\d{4}-\d{2}$/.test(targetMonth)) {
      res.status(400).json({ success: false, message: 'Valid target_month (YYYY-MM) is required.' });
      return;
    }

    const [targetYear, targetMonthNum] = targetMonth.split('-').map(Number);
    const prevYear = targetMonthNum === 1 ? targetYear - 1 : targetYear;
    const prevMonthNum = targetMonthNum === 1 ? 12 : targetMonthNum - 1;
    const overwrite = req.body?.overwrite === true;
    const unitTypeFilter = typeof req.body?.unit_type === 'string' ? req.body.unit_type.trim() : '';
    const vendorGroupFilter = typeof req.body?.vendor_group === 'string' ? req.body.vendor_group.trim() : '';

    const conds = ['ps.period_year = ?', 'ps.period_month = ?', 'u.is_active = 1'];
    const params: any[] = [prevYear, prevMonthNum];
    if (unitTypeFilter === 'Elevator' || unitTypeFilter === 'Eskalator') {
      conds.push('u.unit_type = ?');
      params.push(unitTypeFilter);
    }
    if (vendorGroupFilter && vendorGroupFilter !== 'all') {
      const vgCond = getVendorGroupCondition(vendorGroupFilter, params);
      if (vgCond) conds.push(vgCond);
    }

    const prevRows = await queryAll<any>(
      `SELECT ps.unit_id, ps.vendor_id, ps.unit_type, ps.planned_date, ps.pm_type
       FROM pm_schedules ps
       JOIN units u ON ps.unit_id = u.id
       JOIN vendors v ON u.vendor_id = v.id
       WHERE ${conds.join(' AND ')};`,
      params
    );

    if (prevRows.length === 0) {
      res.status(400).json({
        success: false,
        message: `Tidak ada jadwal PM pada bulan sebelumnya (${prevYear}-${String(prevMonthNum).padStart(2, '0')}) untuk disalin.`
      });
      return;
    }

    const existingTarget = await queryAll<{ unit_id: number }>(
      'SELECT unit_id FROM pm_schedules WHERE period_year = ? AND period_month = ?;',
      [targetYear, targetMonthNum]
    );
    const existingSet = new Set(existingTarget.map((r) => Number(r.unit_id)));

    const maxDayTarget = pmDaysInMonth(targetYear, targetMonthNum);
    const now = new Date().toISOString();
    const actor = req.user!.name;

    let copiedCount = 0;
    let skippedCount = 0;

    await transaction(async () => {
      for (const row of prevRows) {
        const uid = Number(row.unit_id);
        if (!overwrite && existingSet.has(uid)) {
          skippedCount++;
          continue;
        }
        const prevDay = parseInt(String(row.planned_date || '15').slice(8, 10), 10) || 15;
        const clampedDay = Math.min(Math.max(1, prevDay), maxDayTarget);
        const newPlannedDate = `${targetYear}-${String(targetMonthNum).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;

        await execute(
          `INSERT INTO pm_schedules (
             unit_id, vendor_id, unit_type, period_year, period_month,
             planned_date, pm_type, is_excluded, exclusion_reason, notes,
             created_by, updated_by, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, ?)
           ON CONFLICT (unit_id, period_year, period_month) DO UPDATE SET
             planned_date = EXCLUDED.planned_date,
             pm_type = EXCLUDED.pm_type,
             updated_by = EXCLUDED.updated_by,
             updated_at = EXCLUDED.updated_at;`,
          [
            uid,
            Number(row.vendor_id),
            row.unit_type,
            targetYear,
            targetMonthNum,
            newPlannedDate,
            row.pm_type || null,
            actor,
            actor,
            now,
            now
          ]
        );
        copiedCount++;
      }

      if (copiedCount > 0) {
        await execute(
          `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES (?, ?, ?, 'PM_SCHEDULE_COPY', 'PM_SCHEDULE', ?, ?, ?, ?);`,
          [
            req.user!.id,
            actor,
            req.user!.role,
            targetMonth,
            `Copied ${copiedCount} PM schedules from ${prevYear}-${String(prevMonthNum).padStart(2, '0')} to ${targetMonth}`,
            req.ip || '127.0.0.1',
            now
          ]
        );
      }
    });

    res.json({
      success: true,
      copiedCount,
      skippedCount,
      message: `${copiedCount} jadwal PM disalin ke ${targetMonth}${skippedCount > 0 ? ` (${skippedCount} dilewati karena sudah ada)` : ''}.`
    });
  } catch (err: any) {
    console.error('Copy PM schedules error:', err);
    res.status(500).json({ success: false, message: 'Failed to copy schedules from previous month.' });
  }
});

// ===================== DELETE PM SCHEDULE =====================
router.delete('/schedules/:scheduleId', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      res.status(400).json({ success: false, message: 'Invalid schedule ID.' });
      return;
    }
    const existing = await queryOne<any>(
      `SELECT ps.id, ps.planned_date, ps.period_year, ps.period_month, u.name as unit_name
       FROM pm_schedules ps
       JOIN units u ON ps.unit_id = u.id
       WHERE ps.id = ?;`,
      [scheduleId]
    );
    if (!existing) {
      res.status(404).json({ success: false, message: 'PM schedule not found.' });
      return;
    }

    const now = new Date().toISOString();
    await transaction(async () => {
      await execute('DELETE FROM pm_schedules WHERE id = ?;', [scheduleId]);
      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PM_SCHEDULE_DELETE', 'PM_SCHEDULE', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(scheduleId),
          `Deleted PM schedule for ${existing.unit_name} (${existing.planned_date})`,
          req.ip || '127.0.0.1',
          now
        ]
      );
    });

    res.json({ success: true, message: 'Jadwal PM dihapus.' });
  } catch (err: any) {
    console.error('Delete PM schedule error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete PM schedule.' });
  }
});

// ===================== CHECK EXISTING SAME-MONTH PM FOR A UNIT =====================
router.get('/unit-month-check', requireAuth, async (req: Request, res: Response) => {
  try {
    const unitId = parseInt(String(req.query.unit_id || ''), 10);
    const excludeId = parseInt(String(req.query.exclude_id || ''), 10);
    const rawMonth = String(req.query.month || req.query.pm_date || '').trim().slice(0, 7);

    if (!unitId || !/^\d{4}-\d{2}$/.test(rawMonth)) {
      res.json({ success: true, data: [], schedule: null });
      return;
    }

    const [yr, mo] = rawMonth.split('-').map(Number);

    const conds = [
      'pm.unit_id = ?',
      'SUBSTR(pm.pm_date, 1, 7) = ?',
      "pm.approval_status != 'Rejected'"
    ];
    const params: any[] = [unitId, rawMonth];
    if (Number.isInteger(excludeId) && excludeId > 0) {
      conds.push('pm.id != ?');
      params.push(excludeId);
    }

    const [existing, schedRow] = await Promise.all([
      queryAll<any>(
        `SELECT
           pm.id,
           pm.report_number,
           pm.pm_date,
           pm.pm_type,
           pm.approval_status,
           pm.pic_gi_1,
           pm.duration_minutes
         FROM pm_reports pm
         WHERE ${conds.join(' AND ')}
         ORDER BY pm.pm_date DESC, pm.id DESC;`,
        params
      ),
      queryOne<any>(
        `SELECT ps.id, ps.planned_date, ps.pm_type, ps.is_excluded, ps.exclusion_reason, ps.notes,
                v.name as vendor_name, u.unit_type
         FROM pm_schedules ps
         JOIN units u ON ps.unit_id = u.id
         JOIN vendors v ON u.vendor_id = v.id
         WHERE ps.unit_id = ? AND ps.period_year = ? AND ps.period_month = ?;`,
        [unitId, yr, mo]
      ).catch((err: any) => {
        if (err?.code === '42P01' || /pm_schedules/i.test(String(err?.message || ''))) {
          return null;
        }
        throw err;
      })
    ]);

    const schedule = schedRow
      ? (() => {
          const tol = getPmToleranceSpec(schedRow.vendor_name, schedRow.unit_type);
          return {
            id: Number(schedRow.id),
            planned_date: schedRow.planned_date,
            pm_type: schedRow.pm_type,
            is_excluded: Number(schedRow.is_excluded) === 1,
            exclusion_reason: schedRow.exclusion_reason,
            notes: schedRow.notes,
            tolerance_days: tol.toleranceDays,
            tolerance_mode: tol.toleranceMode,
            tolerance_label: tol.toleranceLabel
          };
        })()
      : null;

    res.json({ success: true, data: existing, schedule });
  } catch (err: any) {
    console.error('PM unit-month-check error:', err);
    res.status(500).json({ success: false, message: 'Failed to check PM history for this month.' });
  }
});

// ===================== EXPORT PM REPORTS TO EXCEL =====================
router.get('/export.xlsx', async (req: Request, res: Response) => {
  try {
    let authUser = req.user;
    if (!authUser) {
      const tokenStr = (req.query.token as string) || '';
      if (tokenStr) {
        const payload = verifyToken(tokenStr);
        if (payload?.id) {
          const u = await queryOne<any>(
            'SELECT id, email, name, role, is_active FROM users WHERE id = ?;',
            [payload.id]
          );
          if (u && u.is_active === 1) authUser = u;
        }
      }
    }
    if (!authUser) {
      res.status(401).json({ success: false, message: 'Autentikasi diperlukan untuk export Excel.' });
      return;
    }

    const { unit_type, vendor_group, approval_status, finding_status, pm_type, start_date, end_date } = req.query;
    const conditions: string[] = [];
    const params: any[] = [];

    if (unit_type === 'Eskalator' || unit_type === 'Elevator') {
      conditions.push('pm.unit_type = ?');
      params.push(unit_type);
    }
    if (vendor_group && vendor_group !== 'all') {
      const vc = getVendorGroupCondition(String(vendor_group), params);
      if (vc) conditions.push(vc);
    }
    if (approval_status && approval_status !== 'all') {
      conditions.push('pm.approval_status = ?');
      params.push(String(approval_status));
    }
    if (finding_status && finding_status !== 'all') {
      conditions.push('pm.finding_status = ?');
      params.push(String(finding_status));
    }
    if (pm_type && pm_type !== 'all') {
      conditions.push('pm.pm_type = ?');
      params.push(String(pm_type));
    }
    if (start_date) {
      conditions.push('pm.pm_date >= ?');
      params.push(String(start_date));
    }
    if (end_date) {
      conditions.push('pm.pm_date <= ?');
      params.push(String(end_date));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const reports = await queryAll<any>(
      `SELECT
         pm.*,
         v.name as vendor_name,
         u.name as unit_name,
         COALESCE(NULLIF(pm.area, ''), u.area) as resolved_area
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       LEFT JOIN units u ON pm.unit_id = u.id
       ${whereClause}
       ORDER BY pm.pm_date DESC, pm.id DESC;`,
      params
    );

    const ids = reports.map((r) => Number(r.id)).filter((id) => Number.isInteger(id) && id > 0);
    let allActs: any[] = [];
    let allFinds: any[] = [];
    if (ids.length > 0) {
      const ph = ids.map(() => '?').join(', ');
      allActs = await queryAll<any>(`SELECT * FROM pm_activities WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`, ids);
      allFinds = await queryAll<any>(`SELECT * FROM pm_findings WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`, ids);
    }

    const actsMap = new Map<number, any[]>();
    for (const a of allActs) {
      const k = Number(a.pm_report_id);
      actsMap.set(k, [...(actsMap.get(k) || []), a]);
    }
    const findsMap = new Map<number, any[]>();
    for (const f of allFinds) {
      const k = Number(f.pm_report_id);
      findsMap.set(k, [...(findsMap.get(k) || []), f]);
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Grand Indonesia VT Engineering';
    wb.created = new Date();

    const emeraldHeaderFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    const emeraldSubFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDFA' } };
    const zebraFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const borderThin: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFCCFBF1' } },
      bottom: { style: 'thin', color: { argb: 'FFCCFBF1' } },
      left: { style: 'thin', color: { argb: 'FFCCFBF1' } },
      right: { style: 'thin', color: { argb: 'FFCCFBF1' } }
    };

    // Sheet 1: Summary
    const wsSum = wb.addWorksheet('PM Summary', { views: [{ showGridLines: true }] });
    wsSum.mergeCells('A1:E1');
    wsSum.getCell('A1').value = 'GRAND INDONESIA — PREVENTIVE MAINTENANCE SUMMARY';
    wsSum.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    wsSum.getCell('A1').fill = emeraldHeaderFill;
    wsSum.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    wsSum.getRow(1).height = 30;

    wsSum.mergeCells('A2:E2');
    wsSum.getCell('A2').value = `Exported: ${getWIBDate()} | Total Reports: ${reports.length}`;
    wsSum.getCell('A2').font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF17352E' } };
    wsSum.getCell('A2').fill = emeraldSubFill;
    wsSum.getRow(2).height = 20;

    const totalEsc = reports.filter((r) => r.unit_type === 'Eskalator').length;
    const totalElv = reports.filter((r) => r.unit_type === 'Elevator').length;
    const totalApp = reports.filter((r) => r.approval_status === 'Approved').length;
    const totalPend = reports.filter((r) => r.approval_status === 'Pending Approval').length;
    const avgDur =
      reports.length > 0
        ? Math.round(reports.reduce((s, r) => s + Number(r.duration_minutes || 0), 0) / reports.length)
        : 0;

    wsSum.addRow([]);
    const kpiHeader = wsSum.addRow(['Metric', 'Value']);
    kpiHeader.eachCell((c) => {
      c.fill = emeraldHeaderFill;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.border = borderThin;
    });

    const kpiRows: Array<[string, number | string]> = [
      ['Total PM Reports', reports.length],
      ['Escalator PM', totalEsc],
      ['Elevator PM', totalElv],
      ['Approved', totalApp],
      ['Pending Approval', totalPend],
      ['Average Duration (Minutes)', avgDur],
      ['Total Recorded Findings', allFinds.length],
      ['Total Part Replacements', allActs.filter((a) => Number(a.is_replacement) === 1).length]
    ];
    kpiRows.forEach((kr, idx) => {
      const row = wsSum.addRow(kr);
      row.eachCell((c) => {
        c.border = borderThin;
        if (idx % 2 === 1) c.fill = zebraFill;
      });
    });
    wsSum.columns = [{ width: 32 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }];

    // Sheet 2: PM Reports Log
    const wsLog = wb.addWorksheet('PM Reports Log', { views: [{ state: 'frozen', ySplit: 1 }] });
    wsLog.columns = [
      { header: 'Report No.', key: 'report_number', width: 18 },
      { header: 'PM Date', key: 'pm_date', width: 14 },
      { header: 'Unit Type', key: 'unit_type', width: 12 },
      { header: 'Unit', key: 'unit_name', width: 14 },
      { header: 'Vendor', key: 'vendor_name', width: 12 },
      { header: 'Area', key: 'area', width: 14 },
      { header: 'PM Type', key: 'pm_type', width: 14 },
      { header: 'Work Hours', key: 'time_range', width: 15 },
      { header: 'Duration (Min)', key: 'duration_minutes', width: 14 },
      { header: 'PIC GI', key: 'pic_gi', width: 20 },
      { header: 'Vendor Technicians', key: 'vendor_techs', width: 24 },
      { header: 'PM Activities', key: 'activities', width: 42 },
      { header: 'Part Replacements', key: 'parts', width: 30 },
      { header: 'Finding Status', key: 'finding_status', width: 16 },
      { header: 'Finding Details', key: 'findings', width: 34 },
      { header: 'Outstanding', key: 'outstanding', width: 26 },
      { header: 'Note', key: 'note', width: 26 },
      { header: 'Approval', key: 'approval_status', width: 16 }
    ];

    const headerRow = wsLog.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((c) => {
      c.fill = emeraldHeaderFill;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      c.border = borderThin;
    });

    reports.forEach((r, idx) => {
      const rid = Number(r.id);
      const rActs = actsMap.get(rid) || [];
      const rFinds = findsMap.get(rid) || [];
      const checks = safeJsonArray(r.checklist_items);
      const actTexts = [
        ...checks,
        ...rActs.map((a) => {
          const acts = safeJsonArray(a.activities).filter((x) => x !== 'Replacement' && x !== 'Penggantian');
          const locs = safeJsonArray(a.locations);
          if (acts.length === 0) return '';
          return `${acts.join(', ')} ${a.component_name}${locs.length ? ` (${locs.join(', ')})` : ''}`;
        })
      ].filter(Boolean);

      const partTexts = rActs
        .filter((a) => Number(a.is_replacement) === 1)
        .map((a) => {
          const locs = safeJsonArray(a.locations);
          return `${a.component_name}${locs.length ? ` (${locs.join(', ')})` : ''} - ${a.quantity || 1} ${a.uom || 'pcs'}`;
        });

      const findTexts = rFinds.map(
        (f) => `${f.issue_condition} ${f.component_name}${f.location ? ` (${f.location})` : ''}`
      );

      const row = wsLog.addRow({
        report_number: sanitizeFormula(r.report_number),
        pm_date: formatDateDisplay(r.pm_date),
        unit_type: r.unit_type === 'Eskalator' ? 'Escalator' : r.unit_type,
        unit_name: sanitizeFormula(r.unit_name || '-'),
        vendor_name: sanitizeFormula(formatVendorName(r.vendor_name)),
        area: sanitizeFormula(r.resolved_area || '-'),
        pm_type: sanitizeFormula(r.pm_type),
        time_range: `${r.start_time}-${r.end_time}`,
        duration_minutes: Number(r.duration_minutes || 0),
        pic_gi: sanitizeFormula([r.pic_gi_1, r.pic_gi_2].filter(Boolean).join(', ')),
        vendor_techs: sanitizeFormula(safeJsonArray(r.vendor_technicians).join(', ')),
        activities: sanitizeFormula(actTexts.join('; ') || '-'),
        parts: sanitizeFormula(partTexts.join('; ') || 'N/A'),
        finding_status:
          r.finding_status === 'yes' ? 'Has Findings' : r.finding_status === 'unknown' ? 'Unknown' : 'None',
        findings: sanitizeFormula(findTexts.join('; ') || '-'),
        outstanding: sanitizeFormula(r.outstanding || '-'),
        note: sanitizeFormula(r.note || '-'),
        approval_status: r.approval_status
      });

      row.eachCell((c) => {
        c.border = borderThin;
        c.alignment = { vertical: 'top', wrapText: true };
        if (idx % 2 === 1) c.fill = zebraFill;
      });
    });

    // Sheet 3: Findings & Parts
    const wsDetail = wb.addWorksheet('Findings & Parts', { views: [{ state: 'frozen', ySplit: 1 }] });
    wsDetail.columns = [
      { header: 'Type', key: 'kind', width: 16 },
      { header: 'Report No.', key: 'report_number', width: 18 },
      { header: 'PM Date', key: 'pm_date', width: 14 },
      { header: 'Unit Type', key: 'unit_type', width: 12 },
      { header: 'Unit', key: 'unit_name', width: 14 },
      { header: 'Component', key: 'component', width: 24 },
      { header: 'Condition / Detail', key: 'detail', width: 26 },
      { header: 'Location', key: 'location', width: 20 },
      { header: 'Quantity', key: 'qty', width: 14 }
    ];
    wsDetail.getRow(1).eachCell((c) => {
      c.fill = emeraldHeaderFill;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      c.border = borderThin;
    });

    const reportById = new Map<number, any>(reports.map((r) => [Number(r.id), r]));
    let detailIdx = 0;
    for (const f of allFinds) {
      const r = reportById.get(Number(f.pm_report_id));
      if (!r) continue;
      const row = wsDetail.addRow({
        kind: 'PM Finding',
        report_number: sanitizeFormula(r.report_number),
        pm_date: formatDateDisplay(r.pm_date),
        unit_type: r.unit_type === 'Eskalator' ? 'Escalator' : r.unit_type,
        unit_name: sanitizeFormula(r.unit_name || '-'),
        component: sanitizeFormula(f.component_name),
        detail: sanitizeFormula(f.issue_condition),
        location: sanitizeFormula(f.location || '-'),
        qty: '-'
      });
      row.eachCell((c) => {
        c.border = borderThin;
        if (detailIdx % 2 === 1) c.fill = zebraFill;
      });
      detailIdx++;
    }
    for (const a of allActs.filter((x) => Number(x.is_replacement) === 1)) {
      const r = reportById.get(Number(a.pm_report_id));
      if (!r) continue;
      const row = wsDetail.addRow({
        kind: 'Part Replacement',
        report_number: sanitizeFormula(r.report_number),
        pm_date: formatDateDisplay(r.pm_date),
        unit_type: r.unit_type === 'Eskalator' ? 'Escalator' : r.unit_type,
        unit_name: sanitizeFormula(r.unit_name || '-'),
        component: sanitizeFormula(a.component_name),
        detail: 'Replaced during PM',
        location: sanitizeFormula(safeJsonArray(a.locations).join(', ') || '-'),
        qty: `${a.quantity || 1} ${a.uom || 'pcs'}`
      });
      row.eachCell((c) => {
        c.border = borderThin;
        if (detailIdx % 2 === 1) c.fill = zebraFill;
      });
      detailIdx++;
    }

    const fileDate = getWIBDate();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Preventive_Maintenance_Report_${fileDate}.xlsx"`
    );
    await wb.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('PM Excel export error:', err);
    res.status(500).json({ success: false, message: 'Failed to export PM reports to Excel.' });
  }
});

// ===================== LIST PM REPORTS =====================
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      search,
      unit_type,
      vendor_group,
      pm_type,
      approval_status,
      finding_status,
      start_date,
      end_date,
      page = '1',
      limit = '50'
    } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    if (unit_type === 'Eskalator' || unit_type === 'Elevator') {
      conditions.push('pm.unit_type = ?');
      params.push(unit_type);
    }
    if (vendor_group && vendor_group !== 'all') {
      const vc = getVendorGroupCondition(String(vendor_group), params);
      if (vc) conditions.push(vc);
    }
    if (pm_type && pm_type !== 'all') {
      conditions.push('pm.pm_type = ?');
      params.push(String(pm_type));
    }
    if (approval_status && approval_status !== 'all') {
      conditions.push('pm.approval_status = ?');
      params.push(String(approval_status));
    }
    if (finding_status && finding_status !== 'all') {
      conditions.push('pm.finding_status = ?');
      params.push(String(finding_status));
    }
    if (start_date) {
      conditions.push('pm.pm_date >= ?');
      params.push(String(start_date));
    }
    if (end_date) {
      conditions.push('pm.pm_date <= ?');
      params.push(String(end_date));
    }
    if (search && String(search).trim()) {
      const q = `%${String(search).trim().toLowerCase()}%`;
      conditions.push(
        `(LOWER(pm.report_number) LIKE ? OR LOWER(COALESCE(u.name, '')) LIKE ? OR LOWER(COALESCE(v.name, '')) LIKE ? OR LOWER(COALESCE(pm.pic_gi_1, '')) LIKE ? OR LOWER(COALESCE(pm.pic_gi_2, '')) LIKE ? OR LOWER(COALESCE(pm.vendor_technicians, '')) LIKE ? OR LOWER(COALESCE(pm.outstanding, '')) LIKE ?)`
      );
      params.push(q, q, q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(String(limit), 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const countRow = await queryOne<{ total: number | string }>(
      `SELECT COUNT(*) as total
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       LEFT JOIN units u ON pm.unit_id = u.id
       ${whereClause};`,
      params
    );
    const total = Number(countRow?.total || 0);

    const rows = await queryAll<any>(
      `SELECT
         pm.*,
         v.name as vendor_name,
         u.name as unit_name,
         COALESCE(NULLIF(pm.area, ''), u.area) as resolved_area,
         pr.id as linked_part_replacement_id,
         pr.report_number as linked_part_report_number
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       LEFT JOIN units u ON pm.unit_id = u.id
       LEFT JOIN part_replacements pr ON pr.source_pm_id = pm.id
       ${whereClause}
       ORDER BY pm.pm_date DESC, pm.id DESC
       LIMIT ? OFFSET ?;`,
      [...params, limitNum, offset]
    );

    const ids = rows.map((r) => Number(r.id)).filter((id) => Number.isInteger(id) && id > 0);
    const actsByRep = new Map<number, any[]>();
    const findsByRep = new Map<number, any[]>();

    if (ids.length > 0) {
      const ph = ids.map(() => '?').join(', ');
      const [acts, finds] = await Promise.all([
        queryAll<any>(`SELECT * FROM pm_activities WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`, ids),
        queryAll<any>(`SELECT * FROM pm_findings WHERE pm_report_id IN (${ph}) ORDER BY id ASC;`, ids)
      ]);
      for (const a of acts) {
        const rid = Number(a.pm_report_id);
        actsByRep.set(rid, [...(actsByRep.get(rid) || []), a]);
      }
      for (const f of finds) {
        const rid = Number(f.pm_report_id);
        findsByRep.set(rid, [...(findsByRep.get(rid) || []), f]);
      }
    }

    const data = rows.map((r) => {
      const rid = Number(r.id);
      const rActs = actsByRep.get(rid) || [];
      const rFinds = findsByRep.get(rid) || [];
      return {
        ...hydrateReportRow({ ...r, area: r.resolved_area }, rActs, rFinds),
        activity_count: rActs.length,
        finding_count: rFinds.length,
        replacement_count: rActs.filter((a) => Number(a.is_replacement) === 1).length
      };
    });

    res.json({
      success: true,
      data,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  } catch (err: any) {
    console.error('List PM reports error:', err);
    res.status(500).json({ success: false, message: 'Failed to load PM reports list.' });
  }
});

// ===================== GET SINGLE PM REPORT =====================
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'Invalid PM report ID.' });
      return;
    }

    const row = await queryOne<any>(
      `SELECT
         pm.*,
         v.name as vendor_name,
         u.name as unit_name,
         COALESCE(NULLIF(pm.area, ''), u.area) as resolved_area,
         cu.name as created_by_name,
         pr.id as linked_part_replacement_id,
         pr.report_number as linked_part_report_number
       FROM pm_reports pm
       LEFT JOIN vendors v ON pm.vendor_id = v.id
       LEFT JOIN units u ON pm.unit_id = u.id
       LEFT JOIN users cu ON pm.created_by_user_id = cu.id
       LEFT JOIN part_replacements pr ON pr.source_pm_id = pm.id
       WHERE pm.id = ?;`,
      [id]
    );

    if (!row) {
      res.status(404).json({ success: false, message: 'PM report not found.' });
      return;
    }

    const [acts, finds] = await Promise.all([
      queryAll<any>('SELECT * FROM pm_activities WHERE pm_report_id = ? ORDER BY id ASC;', [id]),
      queryAll<any>('SELECT * FROM pm_findings WHERE pm_report_id = ? ORDER BY id ASC;', [id])
    ]);

    res.json({
      success: true,
      data: {
        ...hydrateReportRow({ ...row, area: row.resolved_area }, acts, finds),
        activity_count: acts.length,
        finding_count: finds.length,
        replacement_count: acts.filter((a) => Number(a.is_replacement) === 1).length
      }
    });
  } catch (err: any) {
    console.error('Get PM detail error:', err);
    res.status(500).json({ success: false, message: 'Failed to load PM report details.' });
  }
});

// ===================== CREATE PM REPORT =====================
router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    if (req.user?.role === 'Vendor') {
      res.status(403).json({ success: false, message: 'Vendor accounts have monitoring-only (read-only) access.' });
      return;
    }

    const {
      pm_date,
      unit_type,
      unit_id,
      pm_type,
      start_time,
      end_time,
      pic_gi_1,
      pic_gi_2,
      vendor_technicians,
      checklist_items,
      activities,
      finding_status,
      findings,
      outstanding,
      note,
      whatsapp_text
    } = req.body;

    if (!pm_date || !unit_id || !pm_type || !start_time || !end_time || !pic_gi_1) {
      res.status(400).json({ success: false, message: 'Please complete all required PM information.' });
      return;
    }

    if (pic_gi_2 && String(pic_gi_1).trim() === String(pic_gi_2).trim()) {
      res.status(400).json({ success: false, message: 'PIC GI 1 and PIC GI 2 cannot be the same person.' });
      return;
    }

    const vendorTechList: string[] = Array.isArray(vendor_technicians)
      ? vendor_technicians.map((s: any) => String(s).trim()).filter(Boolean)
      : [];
    if (vendorTechList.length === 0) {
      res.status(400).json({ success: false, message: 'At least one vendor technician is required.' });
      return;
    }

    const checklistList: string[] = Array.isArray(checklist_items)
      ? checklist_items.map((s: any) => String(s).trim()).filter(Boolean)
      : [];
    const activityList: any[] = Array.isArray(activities) ? activities : [];
    if (checklistList.length === 0 && activityList.length === 0) {
      res.status(400).json({ success: false, message: 'At least one PM activity is required.' });
      return;
    }

    const normalizedFindingStatus = ['none', 'yes', 'unknown'].includes(finding_status)
      ? finding_status
      : 'none';
    const findingList: any[] =
      normalizedFindingStatus === 'yes' && Array.isArray(findings) ? findings : [];
    if (normalizedFindingStatus === 'yes' && findingList.length === 0) {
      res.status(400).json({ success: false, message: 'At least one finding is required when status is Has Findings.' });
      return;
    }

    const unit = await queryOne<any>(
      'SELECT u.id, u.name, u.vendor_id, u.unit_type, u.area, v.name as vendor_name FROM units u JOIN vendors v ON u.vendor_id = v.id WHERE u.id = ?;',
      [Number(unit_id)]
    );
    if (!unit) {
      res.status(404).json({ success: false, message: 'Unit not found in Master Data.' });
      return;
    }

    const { minutes: durationMinutes, isOvernight } = computeDurationMinutes(String(start_time), String(end_time));
    if (durationMinutes <= 0) {
      res.status(400).json({ success: false, message: 'Start time and end time are invalid.' });
      return;
    }

    const resolvedUnitType = unit.unit_type === 'Elevator' ? 'Elevator' : unit_type === 'Elevator' ? 'Elevator' : 'Eskalator';
    const resolvedArea = deriveAreaFromUnit(unit.name, unit.area);
    const reportNumber = await generatePmReportNumber(String(pm_date));
    const now = new Date().toISOString();
    const autoApprove = isAdminOrCoordinator(req.user!.role);

    const newId = await transaction(async () => {
      const insertRes = await execute(
        `INSERT INTO pm_reports (
           report_number, pm_date, unit_type, vendor_id, unit_id, area, pm_type,
           start_time, end_time, duration_minutes, is_overnight,
           pic_gi_1, pic_gi_2, vendor_technicians, checklist_items,
           finding_status, outstanding, note, whatsapp_text,
           approval_status, approved_by, approved_at,
           created_by_user_id, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          reportNumber,
          String(pm_date).trim(),
          resolvedUnitType,
          Number(unit.vendor_id),
          Number(unit.id),
          resolvedArea,
          String(pm_type).trim(),
          String(start_time).trim(),
          String(end_time).trim(),
          durationMinutes,
          isOvernight,
          String(pic_gi_1).trim(),
          pic_gi_2 ? String(pic_gi_2).trim() : null,
          JSON.stringify(vendorTechList),
          JSON.stringify(checklistList),
          normalizedFindingStatus,
          outstanding ? String(outstanding).trim() : null,
          note ? String(note).trim() : null,
          String(whatsapp_text || '').trim(),
          autoApprove ? 'Approved' : 'Pending Approval',
          autoApprove ? req.user!.name : null,
          autoApprove ? now : null,
          req.user!.id,
          now,
          now
        ]
      );

      const pmId = Number(insertRes.lastInsertRowid);

      for (const act of activityList) {
        const comp = String(act.component_name || '').trim();
        if (!comp) continue;
        const locs = Array.isArray(act.locations) ? act.locations.map((x: any) => String(x).trim()).filter(Boolean) : [];
        const acts = Array.isArray(act.activities) ? act.activities.map((x: any) => String(x).trim()).filter(Boolean) : [];
        const isRepl =
          act.is_replacement || acts.includes('Replacement') || acts.includes('Penggantian') ? 1 : 0;
        await execute(
          `INSERT INTO pm_activities (pm_report_id, component_name, locations, activities, is_replacement, quantity, uom)
           VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            pmId,
            comp,
            JSON.stringify(locs),
            JSON.stringify(acts),
            isRepl,
            isRepl && act.quantity !== undefined && act.quantity !== null && String(act.quantity).trim() !== ''
              ? String(act.quantity).trim()
              : null,
            act.uom ? String(act.uom).trim() : 'pcs'
          ]
        );
      }

      for (const f of findingList) {
        const comp = String(f.component_name || '').trim();
        const cond = String(f.issue_condition || '').trim();
        if (!comp || !cond) continue;
        await execute(
          `INSERT INTO pm_findings (pm_report_id, component_name, issue_condition, location)
           VALUES (?, ?, ?, ?);`,
          [pmId, comp, cond, f.location ? String(f.location).trim() : null]
        );
      }

      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PM_CREATE', 'PM_REPORT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(pmId),
          `Created PM report ${reportNumber} for unit ${unit.name} (${resolvedUnitType === 'Eskalator' ? 'Escalator' : resolvedUnitType}, Type ${pm_type}) — Status: ${autoApprove ? 'Approved' : 'Pending Approval'}`,
          req.ip || '127.0.0.1',
          now
        ]
      );

      return pmId;
    });

    let syncedPartId: number | null = null;
    if (autoApprove) {
      syncedPartId = await syncPmToPartReplacement(newId);
    }

    res.status(201).json({
      success: true,
      id: newId,
      report_number: reportNumber,
      approval_status: autoApprove ? 'Approved' : 'Pending Approval',
      synced_part_replacement_id: syncedPartId,
      message: autoApprove
        ? 'PM report saved and approved.'
        : 'PM report submitted and awaiting Admin/Coordinator approval.'
    });
  } catch (err: any) {
    console.error('Create PM report error:', err);
    res.status(500).json({ success: false, message: 'Failed to save PM report: ' + (err?.message || err) });
  }
});

// ===================== UPDATE PM REPORT =====================
router.patch('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await queryOne<any>('SELECT * FROM pm_reports WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'PM report not found.' });
      return;
    }

    const privileged = isAdminOrCoordinator(req.user!.role);
    const isCreator = Number(existing.created_by_user_id) === Number(req.user!.id);
    if (!privileged && (!isCreator || existing.approval_status === 'Approved')) {
      res.status(403).json({ success: false, message: 'You do not have permission to edit this PM report.' });
      return;
    }

    const {
      pm_date,
      unit_type,
      unit_id,
      pm_type,
      start_time,
      end_time,
      pic_gi_1,
      pic_gi_2,
      vendor_technicians,
      checklist_items,
      activities,
      finding_status,
      findings,
      outstanding,
      note,
      whatsapp_text
    } = req.body;

    const unit = await queryOne<any>(
      'SELECT u.id, u.name, u.vendor_id, u.unit_type, u.area, v.name as vendor_name FROM units u JOIN vendors v ON u.vendor_id = v.id WHERE u.id = ?;',
      [Number(unit_id || existing.unit_id)]
    );
    if (!unit) {
      res.status(404).json({ success: false, message: 'Unit not found.' });
      return;
    }

    const st = String(start_time || existing.start_time).trim();
    const et = String(end_time || existing.end_time).trim();
    const { minutes: durationMinutes, isOvernight } = computeDurationMinutes(st, et);
    if (durationMinutes <= 0) {
      res.status(400).json({ success: false, message: 'Start time and end time are invalid.' });
      return;
    }

    const vendorTechList: string[] = Array.isArray(vendor_technicians)
      ? vendor_technicians.map((s: any) => String(s).trim()).filter(Boolean)
      : safeJsonArray(existing.vendor_technicians);
    const checklistList: string[] = Array.isArray(checklist_items)
      ? checklist_items.map((s: any) => String(s).trim()).filter(Boolean)
      : safeJsonArray(existing.checklist_items);
    const activityList: any[] = Array.isArray(activities) ? activities : [];
    const normalizedFindingStatus = ['none', 'yes', 'unknown'].includes(finding_status)
      ? finding_status
      : existing.finding_status;
    const findingList: any[] =
      normalizedFindingStatus === 'yes' && Array.isArray(findings) ? findings : [];

    const resolvedUnitType = unit.unit_type === 'Elevator' ? 'Elevator' : unit_type === 'Elevator' ? 'Elevator' : 'Eskalator';
    const resolvedArea = deriveAreaFromUnit(unit.name, unit.area);
    const now = new Date().toISOString();

    // If a non-privileged user edits a Rejected report, move back to Pending Approval
    const nextApprovalStatus =
      !privileged && existing.approval_status === 'Rejected'
        ? 'Pending Approval'
        : existing.approval_status;

    await transaction(async () => {
      await execute(
        `UPDATE pm_reports SET
           pm_date = ?,
           unit_type = ?,
           vendor_id = ?,
           unit_id = ?,
           area = ?,
           pm_type = ?,
           start_time = ?,
           end_time = ?,
           duration_minutes = ?,
           is_overnight = ?,
           pic_gi_1 = ?,
           pic_gi_2 = ?,
           vendor_technicians = ?,
           checklist_items = ?,
           finding_status = ?,
           outstanding = ?,
           note = ?,
           whatsapp_text = ?,
           approval_status = ?,
           rejection_reason = CASE WHEN ? = 'Pending Approval' THEN NULL ELSE rejection_reason END,
           rejected_by = CASE WHEN ? = 'Pending Approval' THEN NULL ELSE rejected_by END,
           rejected_at = CASE WHEN ? = 'Pending Approval' THEN NULL ELSE rejected_at END,
           updated_at = ?
         WHERE id = ?;`,
        [
          String(pm_date || existing.pm_date).trim(),
          resolvedUnitType,
          Number(unit.vendor_id),
          Number(unit.id),
          resolvedArea,
          String(pm_type || existing.pm_type).trim(),
          st,
          et,
          durationMinutes,
          isOvernight,
          String(pic_gi_1 || existing.pic_gi_1).trim(),
          pic_gi_2 !== undefined ? (pic_gi_2 ? String(pic_gi_2).trim() : null) : existing.pic_gi_2,
          JSON.stringify(vendorTechList),
          JSON.stringify(checklistList),
          normalizedFindingStatus,
          outstanding !== undefined ? (outstanding ? String(outstanding).trim() : null) : existing.outstanding,
          note !== undefined ? (note ? String(note).trim() : null) : existing.note,
          whatsapp_text !== undefined ? String(whatsapp_text).trim() : existing.whatsapp_text,
          nextApprovalStatus,
          nextApprovalStatus,
          nextApprovalStatus,
          nextApprovalStatus,
          now,
          id
        ]
      );

      await execute('DELETE FROM pm_activities WHERE pm_report_id = ?;', [id]);
      for (const act of activityList) {
        const comp = String(act.component_name || '').trim();
        if (!comp) continue;
        const locs = Array.isArray(act.locations) ? act.locations.map((x: any) => String(x).trim()).filter(Boolean) : [];
        const acts = Array.isArray(act.activities) ? act.activities.map((x: any) => String(x).trim()).filter(Boolean) : [];
        const isRepl =
          act.is_replacement || acts.includes('Replacement') || acts.includes('Penggantian') ? 1 : 0;
        await execute(
          `INSERT INTO pm_activities (pm_report_id, component_name, locations, activities, is_replacement, quantity, uom)
           VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            id,
            comp,
            JSON.stringify(locs),
            JSON.stringify(acts),
            isRepl,
            isRepl && act.quantity !== undefined && act.quantity !== null && String(act.quantity).trim() !== ''
              ? String(act.quantity).trim()
              : null,
            act.uom ? String(act.uom).trim() : 'pcs'
          ]
        );
      }

      await execute('DELETE FROM pm_findings WHERE pm_report_id = ?;', [id]);
      for (const f of findingList) {
        const comp = String(f.component_name || '').trim();
        const cond = String(f.issue_condition || '').trim();
        if (!comp || !cond) continue;
        await execute(
          `INSERT INTO pm_findings (pm_report_id, component_name, issue_condition, location)
           VALUES (?, ?, ?, ?);`,
          [id, comp, cond, f.location ? String(f.location).trim() : null]
        );
      }

      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PM_UPDATE', 'PM_REPORT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(id),
          `Updated PM report ${existing.report_number} (${unit.name})`,
          req.ip || '127.0.0.1',
          now
        ]
      );
    });

    await syncPmToPartReplacement(id);

    res.json({
      success: true,
      message: 'PM report updated successfully.'
    });
  } catch (err: any) {
    console.error('Update PM report error:', err);
    res.status(500).json({ success: false, message: 'Failed to update PM report.' });
  }
});

// ===================== APPROVE PM REPORT =====================
router.post('/:id/approve', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await queryOne<any>('SELECT id, report_number FROM pm_reports WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'PM report not found.' });
      return;
    }

    const now = new Date().toISOString();
    await execute(
      `UPDATE pm_reports SET
         approval_status = 'Approved',
         approved_by = ?,
         approved_at = ?,
         rejection_reason = NULL,
         rejected_by = NULL,
         rejected_at = NULL,
         updated_at = ?
       WHERE id = ?;`,
      [req.user!.name, now, now, id]
    );

    const syncedPartId = await syncPmToPartReplacement(id);

    await execute(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, 'PM_APPROVE', 'PM_REPORT', ?, ?, ?, ?);`,
      [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        String(id),
        `Approved PM report ${existing.report_number}${syncedPartId ? ' (auto-synced to Part Report)' : ''}`,
        req.ip || '127.0.0.1',
        now
      ]
    );

    res.json({
      success: true,
      synced_part_replacement_id: syncedPartId,
      message: syncedPartId
        ? 'PM report approved and part replacements automatically synced to Part Report.'
        : 'PM report approved successfully.'
    });
  } catch (err: any) {
    console.error('Approve PM error:', err);
    res.status(500).json({ success: false, message: 'Failed to approve PM report.' });
  }
});

// ===================== REJECT PM REPORT =====================
router.post('/:id/reject', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const reason = typeof req.body?.rejection_reason === 'string' ? req.body.rejection_reason.trim() : '';
    if (!reason) {
      res.status(400).json({ success: false, message: 'Rejection reason is required.' });
      return;
    }

    const existing = await queryOne<any>('SELECT id, report_number FROM pm_reports WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'PM report not found.' });
      return;
    }

    const now = new Date().toISOString();
    await execute(
      `UPDATE pm_reports SET
         approval_status = 'Rejected',
         rejection_reason = ?,
         rejected_by = ?,
         rejected_at = ?,
         approved_by = NULL,
         approved_at = NULL,
         updated_at = ?
       WHERE id = ?;`,
      [reason, req.user!.name, now, now, id]
    );

    await syncPmToPartReplacement(id);

    await execute(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, 'PM_REJECT', 'PM_REPORT', ?, ?, ?, ?);`,
      [
        req.user!.id,
        req.user!.name,
        req.user!.role,
        String(id),
        `Rejected PM report ${existing.report_number} — Reason: ${reason}`,
        req.ip || '127.0.0.1',
        now
      ]
    );

    res.json({ success: true, message: 'PM report rejected.' });
  } catch (err: any) {
    console.error('Reject PM error:', err);
    res.status(500).json({ success: false, message: 'Failed to reject PM report.' });
  }
});

// ===================== DELETE PM REPORT =====================
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await queryOne<any>('SELECT * FROM pm_reports WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'PM report not found.' });
      return;
    }

    const privileged = isAdminOrCoordinator(req.user!.role);
    const isCreator = Number(existing.created_by_user_id) === Number(req.user!.id);
    if (!privileged && (!isCreator || existing.approval_status === 'Approved')) {
      res.status(403).json({ success: false, message: 'You do not have permission to delete this PM report.' });
      return;
    }

    const now = new Date().toISOString();
    await transaction(async () => {
      await execute('DELETE FROM part_replacements WHERE source_pm_id = ?;', [id]);
      await execute('DELETE FROM pm_reports WHERE id = ?;', [id]);
      await execute(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, 'PM_DELETE', 'PM_REPORT', ?, ?, ?, ?);`,
        [
          req.user!.id,
          req.user!.name,
          req.user!.role,
          String(id),
          `Deleted PM report ${existing.report_number}`,
          req.ip || '127.0.0.1',
          now
        ]
      );
    });

    res.json({ success: true, message: 'PM report deleted successfully.' });
  } catch (err: any) {
    console.error('Delete PM error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete PM report.' });
  }
});

export default router;
