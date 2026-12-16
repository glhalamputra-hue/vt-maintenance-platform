import { Router, Request, Response } from 'express';
import { queryAll, queryOne } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/summary', requireAuth, async (req: Request, res: Response) => {
  const { period = 'all', start_date, end_date } = req.query;

  const conditions: string[] = [];
  const params: any[] = [];

  const today = new Date().toISOString().split('T')[0];

  if (period === 'today') {
    conditions.push('t.problem_date = ?');
    params.push(today);
  } else if (period === 'week') {
    // 7 days ago
    const d = new Date();
    d.setDate(d.getDate() - 7);
    const weekAgo = d.toISOString().split('T')[0];
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(weekAgo, today);
  } else if (period === 'this_month') {
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(firstOfMonth, today);
  } else if (period === 'month') {
    // 30 days ago
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const monthAgo = d.toISOString().split('T')[0];
    conditions.push('t.problem_date >= ? AND t.problem_date <= ?');
    params.push(monthAgo, today);
  } else if (period === 'custom') {
    if (start_date) {
      conditions.push('t.problem_date >= ?');
      params.push(start_date as string);
    }
    if (end_date) {
      conditions.push('t.problem_date <= ?');
      params.push(end_date as string);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // 1. Overall stats
  const overallSql = `
    SELECT
      COUNT(*) as total_problem,
      SUM(CASE WHEN t.status = 'OPEN' THEN 1 ELSE 0 END) as total_open,
      SUM(CASE WHEN t.status = 'CLOSE' THEN 1 ELSE 0 END) as total_close
    FROM tickets t
    ${whereClause};
  `;
  const overallRow = await queryOne<{ total_problem: number | string; total_open: number | string; total_close: number | string }>(overallSql, params);
  const overall = {
    total_problem: overallRow ? Number(overallRow.total_problem) || 0 : 0,
    total_open: overallRow ? Number(overallRow.total_open) || 0 : 0,
    total_close: overallRow ? Number(overallRow.total_close) || 0 : 0
  };

  // 2. Summary per vendor
  const allVendors = await queryAll<{ id: number; name: string; unit_type: string }>('SELECT id, name, unit_type FROM vendors ORDER BY id ASC;');
  const vendorStatsSql = `
    SELECT
      t.vendor_id,
      v.name as vendor_name,
      t.unit_type,
      COUNT(*) as total,
      SUM(CASE WHEN t.status = 'OPEN' THEN 1 ELSE 0 END) as open_count,
      SUM(CASE WHEN t.status = 'CLOSE' THEN 1 ELSE 0 END) as close_count
    FROM tickets t
    LEFT JOIN vendors v ON t.vendor_id = v.id
    ${whereClause}
    GROUP BY t.vendor_id, v.name, t.unit_type;
  `;
  const vendorStatsRows = await queryAll<{ vendor_id: number; vendor_name: string; unit_type: string; total: number | string; open_count: number | string; close_count: number | string }>(vendorStatsSql, params);
  const vendorStatsMap: Record<number, { total: number; open: number; close: number }> = {};
  for (const row of vendorStatsRows) {
    if (!vendorStatsMap[row.vendor_id]) {
      vendorStatsMap[row.vendor_id] = { total: 0, open: 0, close: 0 };
    }
    vendorStatsMap[row.vendor_id].total += Number(row.total) || 0;
    vendorStatsMap[row.vendor_id].open += Number(row.open_count) || 0;
    vendorStatsMap[row.vendor_id].close += Number(row.close_count) || 0;
  }

  const vendorSummary = allVendors.map(v => {
    const stats = vendorStatsMap[v.id] || { total: 0, open: 0, close: 0 };
    return {
      vendor_id: v.id,
      vendor_name: v.name,
      unit_type: v.unit_type,
      total: stats.total,
      open: stats.open,
      close: stats.close
    };
  });

  const apexDb = allVendors.find(v => (v.name || '').toUpperCase().includes('APEX'));
  const vertexDb = allVendors.find(v => (v.name || '').toUpperCase().includes('VERTEX'));
  const kinetixDb = allVendors.find(v => (v.name || '').toUpperCase().includes('KINETIX'));

  // Normalized 3 Vendor Groups: VERTEX, APEX, KINETIX (Elevator & Escalator)
  const vendorGroups = {
    vertex: {
      name: vertexDb?.name || 'Vertex',
      unit_type: 'Elevator',
      total: 0,
      open: 0,
      close: 0,
      elevatorCount: 0,
      escalatorCount: 0
    },
    apex: {
      name: apexDb?.name || 'ApexLift',
      unit_type: 'Elevator',
      total: 0,
      open: 0,
      close: 0,
      elevatorCount: 0,
      escalatorCount: 0
    },
    kinetix: {
      name: kinetixDb ? 'Kinetix' : 'Kinetix',
      unit_type: 'Elevator & Escalator',
      total: 0,
      open: 0,
      close: 0,
      elevatorCount: 0,
      escalatorCount: 0
    }
  };

  for (const row of vendorStatsRows) {
    const vName = (row.vendor_name || '').toUpperCase();
    const rowTotal = Number(row.total) || 0;
    const rowOpen = Number(row.open_count) || 0;
    const rowClose = Number(row.close_count) || 0;

    if (vName.includes('VERTEX')) {
      if (row.vendor_name) vendorGroups.vertex.name = row.vendor_name;
      vendorGroups.vertex.total += rowTotal;
      vendorGroups.vertex.open += rowOpen;
      vendorGroups.vertex.close += rowClose;
      if (row.unit_type === 'Elevator') vendorGroups.vertex.elevatorCount += rowTotal;
      else vendorGroups.vertex.escalatorCount += rowTotal;
    } else if (vName.includes('APEX')) {
      if (row.vendor_name) vendorGroups.apex.name = row.vendor_name;
      vendorGroups.apex.total += rowTotal;
      vendorGroups.apex.open += rowOpen;
      vendorGroups.apex.close += rowClose;
      if (row.unit_type === 'Elevator') vendorGroups.apex.elevatorCount += rowTotal;
      else vendorGroups.apex.escalatorCount += rowTotal;
    } else if (vName.includes('KINETIX')) {
      vendorGroups.kinetix.total += rowTotal;
      vendorGroups.kinetix.open += rowOpen;
      vendorGroups.kinetix.close += rowClose;
      if (row.unit_type === 'Elevator') {
        vendorGroups.kinetix.elevatorCount += rowTotal;
      } else {
        vendorGroups.kinetix.escalatorCount += rowTotal;
      }
    }
  }

  // 3. Problem Type summary
  const allProblemTypes = await queryAll<{ id: number; name: string }>('SELECT id, name FROM problem_types ORDER BY id ASC;');
  const ptypeStatsSql = `
    SELECT
      t.problem_type_id,
      COUNT(*) as count
    FROM tickets t
    ${whereClause}
    GROUP BY t.problem_type_id;
  `;
  const ptypeRows = await queryAll<{ problem_type_id: number; count: number | string }>(ptypeStatsSql, params);
  const ptypeMap: Record<number, number> = {};
  for (const row of ptypeRows) {
    ptypeMap[row.problem_type_id] = Number(row.count) || 0;
  }

  const problemTypeSummary = allProblemTypes.map(pt => ({
    problem_type_id: pt.id,
    name: pt.name,
    count: ptypeMap[pt.id] || 0
  }));

  // 4. Unit summary (All reported units sorted by total DESC for Top 10 filtering per vendor or all vendors)
  const unitSummarySql = `
    SELECT
      t.unit_id,
      u.name as unit_name,
      t.vendor_id,
      v.name as vendor_name,
      v.unit_type,
      u.area,
      COUNT(*) as total,
      SUM(CASE WHEN t.status = 'OPEN' THEN 1 ELSE 0 END) as open_count,
      SUM(CASE WHEN t.status = 'CLOSE' THEN 1 ELSE 0 END) as close_count
    FROM tickets t
    JOIN units u ON t.unit_id = u.id
    JOIN vendors v ON t.vendor_id = v.id
    ${whereClause}
    GROUP BY t.unit_id, u.name, t.vendor_id, v.name, v.unit_type, u.area
    ORDER BY total DESC;
  `;
  const rawUnitSummary = await queryAll(unitSummarySql, params);
  const unitSummary = rawUnitSummary.map(r => ({
    ...r,
    total: Number(r.total) || 0,
    open_count: Number(r.open_count) || 0,
    close_count: Number(r.close_count) || 0,
  }));

  // 5. Daily Trend (chronological report volume by date, supporting long-term horizontal scrolling)
  const trendSql = `
    SELECT
      t.problem_date as date,
      COUNT(*) as total,
      SUM(CASE WHEN t.status = 'OPEN' THEN 1 ELSE 0 END) as open_count,
      SUM(CASE WHEN t.status = 'CLOSE' THEN 1 ELSE 0 END) as close_count
    FROM tickets t
    ${whereClause}
    GROUP BY t.problem_date
    ORDER BY t.problem_date ASC;
  `;
  const rawTrend = await queryAll(trendSql, params);
  const trend = rawTrend.map(r => ({
    date: r.date,
    total: Number(r.total) || 0,
    open_count: Number(r.open_count) || 0,
    close_count: Number(r.close_count) || 0,
  }));

  // 5b. Daily Trend broken down per vendor
  const vendorTrendSql = `
    SELECT
      t.problem_date as date,
      t.vendor_id,
      v.name as vendor_name,
      t.unit_type,
      COUNT(*) as total,
      SUM(CASE WHEN t.status = 'OPEN' THEN 1 ELSE 0 END) as open_count,
      SUM(CASE WHEN t.status = 'CLOSE' THEN 1 ELSE 0 END) as close_count
    FROM tickets t
    LEFT JOIN vendors v ON t.vendor_id = v.id
    ${whereClause}
    GROUP BY t.problem_date, t.vendor_id, v.name, t.unit_type
    ORDER BY t.problem_date ASC;
  `;
  const rawVendorTrend = await queryAll(vendorTrendSql, params);
  const vendorTrend = rawVendorTrend.map(r => ({
    date: r.date,
    vendor_id: r.vendor_id,
    vendor_name: r.vendor_name,
    unit_type: r.unit_type,
    total: Number(r.total) || 0,
    open_count: Number(r.open_count) || 0,
    close_count: Number(r.close_count) || 0,
  }));

  // 6. Additional Operational Analytics
  // 6a. Recent Call Center Tickets
  const recentSql = `
    SELECT
      t.id,
      t.ticket_number,
      t.problem_date,
      t.problem_time,
      t.unit_type,
      v.name as vendor_name,
      u.name as unit_name,
      t.status,
      t.problem_detail_text,
      t.reporter_name
    FROM tickets t
    LEFT JOIN units u ON t.unit_id = u.id
    LEFT JOIN vendors v ON t.vendor_id = v.id
    ${whereClause}
    ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC
    LIMIT 6;
  `;
  const recentTickets = await queryAll(recentSql, params);

  // 6b. Open Ticket Aging
  const openAgingSql = `
    SELECT
      problem_date,
      problem_time
    FROM tickets
    WHERE status = 'OPEN';
  `;
  const openRows = await queryAll<{ problem_date: string; problem_time: string }>(openAgingSql);
  const nowMs = Date.now();
  let agingUnder24h = 0;
  let aging1to3d = 0;
  let agingOver3d = 0;

  for (const r of openRows) {
    try {
      const dt = new Date(`${r.problem_date}T${r.problem_time || '00:00'}:00`);
      const diffHours = (nowMs - dt.getTime()) / (1000 * 60 * 60);
      if (diffHours < 24) {
        agingUnder24h++;
      } else if (diffHours <= 72) {
        aging1to3d++;
      } else {
        agingOver3d++;
      }
    } catch {
      agingUnder24h++;
    }
  }

  // 6c. Reports by Area (Grand Indonesia 3 Zones: North Wing, South Wing, Central Atrium)
  const standardAreas = ['North Wing', 'South Wing', 'Central Atrium'];
  const areaFilterClause = whereClause
    ? `${whereClause} AND u.area IN ('North Wing', 'South Wing', 'Central Atrium')`
    : `WHERE u.area IN ('North Wing', 'South Wing', 'Central Atrium')`;

  const areaSql = `
    SELECT
      u.area,
      COUNT(*) as count
    FROM tickets t
    JOIN units u ON t.unit_id = u.id
    ${areaFilterClause}
    GROUP BY u.area;
  `;
  const rawAreaRows = await queryAll<{ area: string; count: number | string }>(areaSql, params);
  const areaCountsMap: Record<string, number> = {
    'North Wing': 0,
    'South Wing': 0,
    'Central Atrium': 0
  };
  for (const row of rawAreaRows) {
    if (row.area && areaCountsMap[row.area] !== undefined) {
      areaCountsMap[row.area] = Number(row.count) || 0;
    }
  }

  const areaDistribution = standardAreas.map((area) => ({
    area,
    count: areaCountsMap[area] || 0
  })).sort((a, b) => b.count - a.count);

  res.json({
    success: true,
    data: {
      overall,
      vendorSummary,
      vendorGroups,
      problemTypeSummary,
      unitSummary,
      trend,
      vendorTrend,
      vendors: allVendors,
      analytics: {
        recentTickets,
        aging: {
          under24h: agingUnder24h,
          oneToThreeDays: aging1to3d,
          overThreeDays: agingOver3d,
          totalOpen: openRows.length
        },
        areaDistribution
      },
      filter: {
        period,
        start_date: start_date || null,
        end_date: end_date || null
      }
    }
  });
});

router.get('/entry-notifications', requireAuth, async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const todayWib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
    const [y, m, d] = todayWib.split('-').map(Number);
    const yesterdayWib = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0)).toISOString().split('T')[0];
    const sevenDaysAgoWib = new Date(Date.UTC(y, m - 1, d - 6, 12, 0, 0)).toISOString().split('T')[0];

    const requestedModule = typeof req.query.module === 'string' ? req.query.module.trim() : '';
    const loadCallCenter = !requestedModule || requestedModule === 'call-center';
    const loadParts = !requestedModule || requestedModule === 'part-replacement';
    const loadCategory = !requestedModule || requestedModule === 'report-category';
    const loadPm = !requestedModule || requestedModule === 'preventive-maintenance';

    const isMissingSchemaError = (err: any) =>
      err?.code === '42P01' || err?.code === '42703';

    let todayTickets: any[] = [];
    let yesterdayTickets: any[] = [];
    let openTickets: any[] = [];

    if (loadCallCenter) {
      const ccRows = await queryAll<any>(
        `SELECT
           t.id,
           t.ticket_number,
           t.problem_date,
           t.problem_time,
           t.unit_type,
           t.problem_detail_text,
           t.reporter_name,
           t.status,
           t.approval_status,
           t.is_entrapment,
           t.created_at,
           v.name as vendor_name,
           u.name as unit_name,
           u.area as unit_area
         FROM tickets t
         LEFT JOIN vendors v ON t.vendor_id = v.id
         LEFT JOIN units u ON t.unit_id = u.id
         WHERE t.problem_date IN (?, ?) OR t.status = 'OPEN'
         ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC;`,
        [todayWib, yesterdayWib]
      );

      for (const row of ccRows) {
        if (row.problem_date === todayWib) todayTickets.push(row);
        if (row.problem_date === yesterdayWib) yesterdayTickets.push(row);
        if (row.status === 'OPEN') openTickets.push(row);
      }
    }

    let totalPcs7d = 0;
    let totalSet7d = 0;
    let escalatorReports7d = 0;
    let escalatorPcs7d = 0;
    let escalatorSet7d = 0;
    let elevatorReports7d = 0;
    let elevatorPcs7d = 0;
    let elevatorSet7d = 0;
    let partReports7d: any[] = [];

    if (loadParts) {
      try {
        const partReportsRaw = await queryAll<any>(
          `SELECT
             pr.id,
             pr.report_number,
             pr.replacement_date,
             pr.unit_type,
             pr.source_category,
             pr.technician_name,
             v.name as vendor_name,
             u.name as unit_name,
             u.area as unit_area
           FROM part_replacements pr
           LEFT JOIN vendors v ON pr.vendor_id = v.id
           LEFT JOIN units u ON pr.unit_id = u.id
           WHERE pr.replacement_date >= ?
           ORDER BY pr.replacement_date DESC, pr.id DESC;`,
          [sevenDaysAgoWib]
        );

        const unitTypeByRep = new Map<number, string>();
        for (const r of partReportsRaw) {
          const id = Number(r.id);
          const ut = String(r.unit_type || '');
          unitTypeByRep.set(id, ut);
          if (ut === 'Eskalator') escalatorReports7d += 1;
          else elevatorReports7d += 1;
        }

        const itemsByRep = new Map<number, Array<{ component_name: string; quantity: number; unit: string }>>();
        const validIds = partReportsRaw
          .map((r) => Number(r.id))
          .filter((id) => Number.isInteger(id) && id > 0);

        if (validIds.length > 0) {
          const placeholders = validIds.map(() => '?').join(', ');
          const partItems = await queryAll<any>(
            `SELECT replacement_id, component_name, quantity, unit
             FROM part_replacement_items
             WHERE replacement_id IN (${placeholders})
             ORDER BY id ASC;`,
            validIds
          );

          for (const it of partItems) {
            const repId = Number(it.replacement_id);
            const qty = Number(it.quantity || 0);
            const unitLabel = String(it.unit || 'PCS').toUpperCase() === 'SET' ? 'SET' : 'PCS';
            const isEsc = unitTypeByRep.get(repId) === 'Eskalator';

            if (unitLabel === 'SET') {
              totalSet7d += qty;
              if (isEsc) escalatorSet7d += qty;
              else elevatorSet7d += qty;
            } else {
              totalPcs7d += qty;
              if (isEsc) escalatorPcs7d += qty;
              else elevatorPcs7d += qty;
            }

            const list = itemsByRep.get(repId) || [];
            list.push({
              component_name: String(it.component_name || '').trim(),
              quantity: qty,
              unit: unitLabel
            });
            itemsByRep.set(repId, list);
          }
        }

        partReports7d = partReportsRaw.map((r) => ({
          ...r,
          items: itemsByRep.get(Number(r.id)) || []
        }));
      } catch (partErr: any) {
        if (isMissingSchemaError(partErr) || !requestedModule) {
          console.warn('Entry notifications part replacements fallback:', partErr?.message || partErr);
        } else {
          throw partErr;
        }
      }
    }

    let breakdown7dTickets: any[] = [];
    let needCategoryTickets: any[] = [];
    let otherCategory7dTickets: any[] = [];

    if (loadCategory) {
      try {
        const catRows = await queryAll<any>(
          `SELECT
             t.id,
             t.ticket_number,
             t.problem_date,
             t.problem_time,
             t.unit_type,
             t.problem_detail_text,
             t.reporter_name,
             t.status,
             t.approval_status,
             t.coordinator_category,
             t.is_entrapment,
             t.created_at,
             v.name as vendor_name,
             u.name as unit_name,
             u.area as unit_area
           FROM tickets t
           LEFT JOIN vendors v ON t.vendor_id = v.id
           LEFT JOIN units u ON t.unit_id = u.id
           WHERE (t.problem_date >= ? AND t.coordinator_category IN ('Breakdown', 'Inconvenience', 'Eksternal'))
              OR (t.status = 'CLOSE' AND t.approval_status = 'Approved' AND (t.coordinator_category IS NULL OR TRIM(t.coordinator_category) = ''))
           ORDER BY t.problem_date DESC, t.problem_time DESC, t.id DESC;`,
          [sevenDaysAgoWib]
        );

        for (const row of catRows) {
          const cat = typeof row.coordinator_category === 'string' ? row.coordinator_category.trim() : '';
          if (cat === 'Breakdown' && row.problem_date >= sevenDaysAgoWib) {
            breakdown7dTickets.push(row);
          } else if ((cat === 'Inconvenience' || cat === 'Eksternal') && row.problem_date >= sevenDaysAgoWib) {
            otherCategory7dTickets.push(row);
          } else if (row.status === 'CLOSE' && row.approval_status === 'Approved' && !cat && needCategoryTickets.length < 100) {
            needCategoryTickets.push(row);
          }
        }
      } catch (catErr: any) {
        if (isMissingSchemaError(catErr) || !requestedModule) {
          console.warn('Entry notifications category summary fallback:', catErr?.message || catErr);
        } else {
          throw catErr;
        }
      }
    }

    let pmReports7d: any[] = [];
    let pmPendingApproval: any[] = [];
    let pmWithFindingsOrOutstanding: any[] = [];
    let pmEscalator7d = 0;
    let pmElevator7d = 0;

    if (loadPm) {
      try {
        const pmRows = await queryAll<any>(
          `SELECT
             pm.id,
             pm.report_number,
             pm.pm_date,
             pm.unit_type,
             pm.pm_type,
             pm.start_time,
             pm.end_time,
             pm.duration_minutes,
             pm.pic_gi_1,
             pm.pic_gi_2,
             pm.finding_status,
             pm.outstanding,
             pm.approval_status,
             COALESCE(NULLIF(pm.area, ''), u.area) as area,
             v.name as vendor_name,
             u.name as unit_name
           FROM pm_reports pm
           LEFT JOIN vendors v ON pm.vendor_id = v.id
           LEFT JOIN units u ON pm.unit_id = u.id
           WHERE pm.pm_date >= ?
              OR pm.approval_status = 'Pending Approval'
              OR pm.finding_status = 'yes'
              OR (pm.outstanding IS NOT NULL AND TRIM(pm.outstanding) != '' AND TRIM(pm.outstanding) != '-')
           ORDER BY pm.pm_date DESC, pm.id DESC
           LIMIT 120;`,
          [sevenDaysAgoWib]
        );

        for (const r of pmRows) {
          if (r.pm_date >= sevenDaysAgoWib) {
            pmReports7d.push(r);
            if (r.unit_type === 'Eskalator') pmEscalator7d++;
            else pmElevator7d++;
          }
          if (r.approval_status === 'Pending Approval') {
            pmPendingApproval.push(r);
          }
          const hasOut = r.outstanding && String(r.outstanding).trim() && String(r.outstanding).trim() !== '-';
          if ((r.finding_status === 'yes' || hasOut) && pmWithFindingsOrOutstanding.length < 50) {
            pmWithFindingsOrOutstanding.push(r);
          }
        }
      } catch (pmErr: any) {
        if (isMissingSchemaError(pmErr) || !requestedModule) {
          console.warn('Entry notifications PM summary fallback:', pmErr?.message || pmErr);
        } else {
          throw pmErr;
        }
      }
    }

    res.json({
      success: true,
      data: {
        today: {
          date: todayWib,
          total: todayTickets.length,
          tickets: todayTickets
        },
        yesterday: {
          date: yesterdayWib,
          total: yesterdayTickets.length,
          tickets: yesterdayTickets
        },
        open: {
          total: openTickets.length,
          tickets: openTickets
        },
        partReplacements7d: {
          start_date: sevenDaysAgoWib,
          end_date: todayWib,
          total: partReports7d.length,
          total_pcs: totalPcs7d,
          total_set: totalSet7d,
          total_quantity: totalPcs7d + totalSet7d,
          escalator: {
            total: escalatorReports7d,
            pcs: escalatorPcs7d,
            set: escalatorSet7d
          },
          elevator: {
            total: elevatorReports7d,
            pcs: elevatorPcs7d,
            set: elevatorSet7d
          },
          reports: partReports7d
        },
        categorySummary: {
          start_date: sevenDaysAgoWib,
          end_date: todayWib,
          breakdown7d: {
            total: breakdown7dTickets.length,
            tickets: breakdown7dTickets
          },
          needCategory: {
            total: needCategoryTickets.length,
            tickets: needCategoryTickets
          },
          otherCategory7d: {
            total: otherCategory7dTickets.length,
            tickets: otherCategory7dTickets
          }
        },
        pmSummary: {
          start_date: sevenDaysAgoWib,
          end_date: todayWib,
          last7d: {
            total: pmReports7d.length,
            escalator: pmEscalator7d,
            elevator: pmElevator7d,
            reports: pmReports7d
          },
          pendingApproval: {
            total: pmPendingApproval.length,
            reports: pmPendingApproval
          },
          findingsOrOutstanding: {
            total: pmWithFindingsOrOutstanding.length,
            reports: pmWithFindingsOrOutstanding
          }
        }
      }
    });
  } catch (err: any) {
    console.error('Entry notifications error:', err);
    res.status(500).json({
      success: false,
      message: 'Gagal memuat ringkasan notifikasi laporan.'
    });
  }
});

export default router;
