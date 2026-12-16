import { Router, Request, Response } from 'express';
import { execute, queryAll, queryOne } from '../db.js';
import { requireAuth, requireAdminOrCoordinator } from '../middleware/auth.js';
import { buildVendorKpiDashboard } from '../services/vendorKpiEngine.js';
import { ensureVendorKpiMasterSeeded, VendorScopeCode } from '../services/vendorKpiConfig.js';

const router = Router();

const VALID_SCOPES = new Set<string>([
  'apex-elevator',
  'vertex-elevator',
  'kinetix-elevator',
  'kinetix-escalator'
]);

const VALID_EVAL_FREQS = new Set<string>([
  'Monthly',
  'Quarterly',
  'Semiannual',
  'Yearly',
  'Unverified'
]);

const VALID_PENALTY_RULE_TYPES = new Set<string>([
  'unverified_formula',
  'per_missed_unit',
  'per_breach',
  'per_excess_incident',
  'excess_x_avg_unit_rate_pct',
  'excess_x_monthly_unit_rate_pct',
  'count_x_monthly_unit_rate_pct',
  'unique_units_x_monthly_unit_rate_pct',
  'fixed_per_incident',
  'fixed_per_late_item',
  'availability_shortfall',
  'late_days_x_contract_value_pct',
  'count_x_contract_value_pct'
]);

const VALID_PENALTY_STATUSES = new Set<string>(['estimated', 'verified', 'applied', 'waived']);
const VALID_ACTION_STATUSES = new Set<string>(['Open', 'In Progress', 'Overdue', 'Closed']);
const VALID_RECORD_TYPES = new Set<string>(['metric', 'schedule', 'submission', 'certificate', 'audit', 'incident']);

async function writeAuditLog(
  req: Request,
  action: string,
  entityType: string,
  entityId: string | null,
  details: string
): Promise<void> {
  try {
    await execute(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        req.user?.id ?? null,
        req.user?.name || 'System',
        req.user?.role || 'Unknown',
        action,
        entityType,
        entityId,
        details,
        req.ip || null,
        new Date().toISOString()
      ]
    );
  } catch (err) {
    console.warn('Audit log write notice:', err);
  }
}

function parseOptionalNonNegNumString(val: unknown): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const n = Number(String(val).replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n < 0) return undefined;
  return String(n);
}

function isIsoDate(val: unknown): boolean {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

// 1. GET /dashboard — Full Vendor KPI & Performance Dashboard payload
router.get('/dashboard', requireAuth, async (req: Request, res: Response) => {
  try {
    const yearParam = req.query.year ? parseInt(String(req.query.year), 10) : undefined;
    const monthParam = req.query.month ? parseInt(String(req.query.month), 10) : undefined;
    const periodModeParam =
      String(req.query.period_mode || '').trim().toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
    const vendorParam = req.query.vendor ? String(req.query.vendor).trim() : undefined;
    const equipmentTypeParam = req.query.equipment_type ? String(req.query.equipment_type).trim() : undefined;
    const scopeParam = req.query.scope ? String(req.query.scope).trim() : undefined;

    const data = await buildVendorKpiDashboard({
      year: Number.isFinite(yearParam) ? yearParam : undefined,
      month: Number.isFinite(monthParam) ? monthParam : undefined,
      periodMode: periodModeParam,
      vendor: vendorParam,
      equipmentType: equipmentTypeParam,
      scope: scopeParam
    });

    res.json({ success: true, data });
  } catch (err: any) {
    console.error('Vendor KPI dashboard error:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data Vendor KPI & Performance.' });
  }
});

// 2. GET /records — List supplemental KPI records (filtered by year/scope/kpi_code)
router.get('/records', requireAuth, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const conditions: string[] = [];
    const params: any[] = [];

    if (req.query.year) {
      const yr = parseInt(String(req.query.year), 10);
      if (Number.isFinite(yr)) {
        conditions.push('period_year = ?');
        params.push(yr);
      }
    }
    if (req.query.scope && VALID_SCOPES.has(String(req.query.scope))) {
      conditions.push('scope_code = ?');
      params.push(String(req.query.scope));
    }
    if (req.query.kpi_code) {
      conditions.push('kpi_code = ?');
      params.push(String(req.query.kpi_code).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await queryAll(
      `SELECT * FROM vendor_kpi_records ${whereClause} ORDER BY period_year DESC, period_month DESC NULLS LAST, id DESC LIMIT 300;`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err: any) {
    console.error('Vendor KPI records list error:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data catatan KPI tambahan.' });
  }
});

// 3. POST /records — Add supplemental KPI record (Admin / Coordinator)
router.post('/records', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const {
      scope_code,
      kpi_code,
      period_year,
      period_month,
      period_quarter,
      period_half,
      unit_code,
      record_type,
      actual_value,
      target_count,
      planned_date,
      actual_date,
      expiry_date,
      application_date,
      working_hours_segment,
      has_hard_copy,
      has_soft_copy,
      is_excluded,
      exclusion_reason,
      status_override,
      notes
    } = req.body || {};

    if (!scope_code || !VALID_SCOPES.has(String(scope_code))) {
      res.status(400).json({ success: false, message: 'Scope kontrak tidak valid.' });
      return;
    }
    if (!kpi_code || typeof kpi_code !== 'string') {
      res.status(400).json({ success: false, message: 'Kode KPI wajib diisi.' });
      return;
    }

    const existingRule = await queryOne<{ kpi_code: string; scope_code: string }>(
      'SELECT kpi_code, scope_code FROM vendor_kpi_rules WHERE kpi_code = ? AND scope_code = ?;',
      [kpi_code.trim(), scope_code]
    );
    if (!existingRule) {
      res.status(404).json({ success: false, message: 'Aturan KPI tidak ditemukan pada scope tersebut.' });
      return;
    }

    const yr = parseInt(String(period_year), 10);
    if (!Number.isInteger(yr) || yr < 2020 || yr > 2035) {
      res.status(400).json({ success: false, message: 'Tahun periode tidak valid.' });
      return;
    }

    const mo =
      period_month !== undefined && period_month !== null && period_month !== ''
        ? parseInt(String(period_month), 10)
        : null;
    if (mo !== null && (!Number.isInteger(mo) || mo < 1 || mo > 12)) {
      res.status(400).json({ success: false, message: 'Bulan periode tidak valid (1-12).' });
      return;
    }

    const recType = VALID_RECORD_TYPES.has(String(record_type)) ? String(record_type) : 'metric';
    const cleanVal =
      actual_value !== undefined && actual_value !== null && actual_value !== ''
        ? parseOptionalNonNegNumString(actual_value)
        : null;
    if (actual_value !== undefined && actual_value !== null && actual_value !== '' && cleanVal === undefined) {
      res.status(400).json({ success: false, message: 'Nilai aktual harus berupa angka non-negatif.' });
      return;
    }

    const cleanPlanned = planned_date ? (isIsoDate(planned_date) ? String(planned_date).trim() : null) : null;
    const cleanActual = actual_date ? (isIsoDate(actual_date) ? String(actual_date).trim() : null) : null;
    const cleanExpiry = expiry_date ? (isIsoDate(expiry_date) ? String(expiry_date).trim() : null) : null;
    const cleanApp = application_date ? (isIsoDate(application_date) ? String(application_date).trim() : null) : null;

    const cleanSeg =
      working_hours_segment === 'working' || working_hours_segment === 'non_working'
        ? working_hours_segment
        : null;
    const cleanOverride =
      status_override === 'Compliant' || status_override === 'Breached' || status_override === 'In Progress'
        ? status_override
        : null;

    const nowIso = new Date().toISOString();
    const created = await queryOne<{ id: number }>(
      `INSERT INTO vendor_kpi_records (
        scope_code, kpi_code, period_year, period_month, period_quarter, period_half,
        unit_code, record_type, actual_value, target_count,
        planned_date, actual_date, expiry_date, application_date,
        working_hours_segment, has_hard_copy, has_soft_copy,
        is_excluded, exclusion_reason, status_override, notes,
        created_by, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?
      ) RETURNING id;`,
      [
        scope_code,
        kpi_code.trim(),
        yr,
        mo,
        period_quarter ? parseInt(String(period_quarter), 10) : mo ? Math.ceil(mo / 3) : null,
        period_half ? parseInt(String(period_half), 10) : mo ? (mo <= 6 ? 1 : 2) : null,
        unit_code ? String(unit_code).trim().slice(0, 60) : null,
        recType,
        cleanVal ?? null,
        target_count !== undefined && target_count !== null && target_count !== ''
          ? Math.max(0, parseInt(String(target_count), 10) || 0)
          : null,
        cleanPlanned,
        cleanActual,
        cleanExpiry,
        cleanApp,
        cleanSeg,
        has_hard_copy === undefined || has_hard_copy === null ? null : has_hard_copy ? 1 : 0,
        has_soft_copy === undefined || has_soft_copy === null ? null : has_soft_copy ? 1 : 0,
        is_excluded ? 1 : 0,
        exclusion_reason ? String(exclusion_reason).trim().slice(0, 300) : null,
        cleanOverride,
        notes ? String(notes).trim().slice(0, 500) : null,
        req.user?.name || 'Admin',
        nowIso,
        nowIso
      ]
    );

    await writeAuditLog(
      req,
      'CREATE_KPI_RECORD',
      'vendor_kpi_record',
      String(created?.id || ''),
      `Added supplemental KPI record for ${kpi_code} (${scope_code}, ${yr}-${mo ?? 'ALL'})`
    );

    res.status(201).json({ success: true, id: created?.id, message: 'Data KPI tambahan berhasil disimpan.' });
  } catch (err: any) {
    console.error('Create KPI record error:', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan data KPI tambahan.' });
  }
});

// 4. DELETE /records/:id — Delete supplemental KPI record (Admin / Coordinator)
router.delete('/records/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'ID catatan tidak valid.' });
      return;
    }
    const existing = await queryOne<{ id: number; kpi_code: string; scope_code: string }>(
      'SELECT id, kpi_code, scope_code FROM vendor_kpi_records WHERE id = ?;',
      [id]
    );
    if (!existing) {
      res.status(404).json({ success: false, message: 'Catatan KPI tidak ditemukan.' });
      return;
    }

    await execute('DELETE FROM vendor_kpi_records WHERE id = ?;', [id]);
    await writeAuditLog(
      req,
      'DELETE_KPI_RECORD',
      'vendor_kpi_record',
      String(id),
      `Deleted supplemental KPI record #${id} (${existing.kpi_code}, ${existing.scope_code})`
    );
    res.json({ success: true, message: 'Catatan KPI tambahan berhasil dihapus.' });
  } catch (err: any) {
    console.error('Delete KPI record error:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus catatan KPI.' });
  }
});

// 5. PATCH /scopes/:scopeCode — Update contract scope rates, operating hours, dates, version (Admin / Coordinator)
router.patch('/scopes/:scopeCode', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const scopeCode = String(req.params.scopeCode || '').trim() as VendorScopeCode;
    if (!VALID_SCOPES.has(scopeCode)) {
      res.status(400).json({ success: false, message: 'Kode scope kontrak tidak valid.' });
      return;
    }

    const existing = await queryOne<any>(
      'SELECT * FROM vendor_contract_scopes WHERE scope_code = ?;',
      [scopeCode]
    );
    if (!existing) {
      res.status(404).json({ success: false, message: 'Scope kontrak tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const monthlyUnitRate = parseOptionalNonNegNumString(body.monthly_unit_rate);
    const avgMonthlyUnitRate = parseOptionalNonNegNumString(body.avg_monthly_unit_rate);
    const totalContractValue = parseOptionalNonNegNumString(body.total_contract_value);
    const operatingHoursPerDay = parseOptionalNonNegNumString(body.operating_hours_per_day);

    if (
      (body.monthly_unit_rate !== undefined && monthlyUnitRate === undefined) ||
      (body.avg_monthly_unit_rate !== undefined && avgMonthlyUnitRate === undefined) ||
      (body.total_contract_value !== undefined && totalContractValue === undefined) ||
      (body.operating_hours_per_day !== undefined && operatingHoursPerDay === undefined)
    ) {
      res.status(400).json({ success: false, message: 'Nilai tarif kontrak dan jam operasional harus angka non-negatif.' });
      return;
    }

    if (operatingHoursPerDay && Number(operatingHoursPerDay) > 24) {
      res.status(400).json({ success: false, message: 'Jam operasional per hari tidak boleh melebihi 24 jam.' });
      return;
    }

    const contractUnitCount =
      body.contract_unit_count !== undefined
        ? parseInt(String(body.contract_unit_count), 10)
        : existing.contract_unit_count;
    if (!Number.isInteger(contractUnitCount) || contractUnitCount <= 0 || contractUnitCount > 1000) {
      res.status(400).json({ success: false, message: 'Jumlah unit kontrak tidak valid.' });
      return;
    }

    const contractStartDate = body.contract_start_date
      ? isIsoDate(body.contract_start_date)
        ? String(body.contract_start_date).trim()
        : existing.contract_start_date
      : existing.contract_start_date;
    const contractEndDate = body.contract_end_date
      ? isIsoDate(body.contract_end_date)
        ? String(body.contract_end_date).trim()
        : existing.contract_end_date
      : existing.contract_end_date;
    const effectiveDate = body.effective_date
      ? isIsoDate(body.effective_date)
        ? String(body.effective_date).trim()
        : existing.effective_date
      : existing.effective_date;

    const opHoursVerified =
      body.operating_hours_verified !== undefined
        ? body.operating_hours_verified
          ? 1
          : 0
        : existing.operating_hours_verified;

    const nowIso = new Date().toISOString();
    await execute(
      `UPDATE vendor_contract_scopes
       SET contract_unit_count = ?,
           contract_start_date = ?,
           contract_end_date = ?,
           monthly_unit_rate = ?,
           avg_monthly_unit_rate = ?,
           total_contract_value = ?,
           operating_hours_per_day = ?,
           operating_hours_verified = ?,
           contract_version = ?,
           effective_date = ?,
           notes = ?,
           updated_by = ?,
           updated_at = ?
       WHERE scope_code = ?;`,
      [
        contractUnitCount,
        contractStartDate,
        contractEndDate,
        monthlyUnitRate === undefined ? existing.monthly_unit_rate : monthlyUnitRate,
        avgMonthlyUnitRate === undefined ? existing.avg_monthly_unit_rate : avgMonthlyUnitRate,
        totalContractValue === undefined ? existing.total_contract_value : totalContractValue,
        operatingHoursPerDay === undefined ? existing.operating_hours_per_day : operatingHoursPerDay,
        opHoursVerified,
        body.contract_version ? String(body.contract_version).trim().slice(0, 40) : existing.contract_version,
        effectiveDate,
        body.notes !== undefined ? String(body.notes || '').trim().slice(0, 600) : existing.notes,
        req.user?.name || 'Admin',
        nowIso,
        scopeCode
      ]
    );

    // If operating hours on Kinetix Elevator verified with valid hours, keep KNX-L03 verification synced if requested
    if (scopeCode === 'kinetix-elevator' && opHoursVerified === 1 && (operatingHoursPerDay || existing.operating_hours_per_day)) {
      await execute(
        `UPDATE vendor_kpi_rules
         SET verification_status = 'verified', verification_note = NULL, updated_by = ?, updated_at = ?
         WHERE kpi_code = 'KNX-L03' AND verification_status = 'unverified';`,
        [req.user?.name || 'Admin', nowIso]
      );
    }

    await writeAuditLog(
      req,
      'UPDATE_CONTRACT_SCOPE',
      'vendor_contract_scope',
      scopeCode,
      `Updated contract scope ${scopeCode} (units=${contractUnitCount}, opHoursVerified=${opHoursVerified})`
    );

    res.json({ success: true, message: 'Konfigurasi kontrak berhasil diperbarui.' });
  } catch (err: any) {
    console.error('Update contract scope error:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui konfigurasi kontrak.' });
  }
});

// 6. PATCH /rules/:kpiCode — Edit & verify individual KPI rule (Admin / Coordinator)
router.patch('/rules/:kpiCode', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const kpiCode = String(req.params.kpiCode || '').trim();
    const existing = await queryOne<any>('SELECT * FROM vendor_kpi_rules WHERE kpi_code = ?;', [kpiCode]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Aturan KPI tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const evalFreq =
      body.evaluation_frequency && VALID_EVAL_FREQS.has(String(body.evaluation_frequency))
        ? String(body.evaluation_frequency)
        : existing.evaluation_frequency;
    const penFreq =
      body.penalty_evaluation_frequency && VALID_EVAL_FREQS.has(String(body.penalty_evaluation_frequency))
        ? String(body.penalty_evaluation_frequency)
        : existing.penalty_evaluation_frequency;
    const penRuleType =
      body.penalty_rule_type && VALID_PENALTY_RULE_TYPES.has(String(body.penalty_rule_type))
        ? String(body.penalty_rule_type)
        : existing.penalty_rule_type;
    const verificationStatus =
      body.verification_status === 'verified' || body.verification_status === 'unverified'
        ? body.verification_status
        : existing.verification_status;

    const targetValue = parseOptionalNonNegNumString(body.target_value);
    const penaltyMultiplier = parseOptionalNonNegNumString(body.penalty_multiplier);
    if (
      (body.target_value !== undefined && targetValue === undefined) ||
      (body.penalty_multiplier !== undefined && penaltyMultiplier === undefined)
    ) {
      res.status(400).json({ success: false, message: 'Nilai target dan pengali penalti harus angka non-negatif.' });
      return;
    }

    const toleranceDays =
      body.tolerance_days !== undefined
        ? body.tolerance_days === null || body.tolerance_days === ''
          ? null
          : Math.max(0, parseInt(String(body.tolerance_days), 10) || 0)
        : existing.tolerance_days;

    const nowIso = new Date().toISOString();
    await execute(
      `UPDATE vendor_kpi_rules
       SET evaluation_frequency = ?,
           penalty_evaluation_frequency = ?,
           target_value = ?,
           target_display = ?,
           tolerance_text = ?,
           tolerance_days = ?,
           contractual_exclusions = ?,
           penalty_rule_type = ?,
           penalty_formula_text = ?,
           penalty_multiplier = ?,
           verification_status = ?,
           verification_note = ?,
           effective_date = ?,
           updated_by = ?,
           updated_at = ?
       WHERE kpi_code = ?;`,
      [
        evalFreq,
        penFreq,
        targetValue === undefined ? existing.target_value : targetValue,
        body.target_display ? String(body.target_display).trim().slice(0, 120) : existing.target_display,
        body.tolerance_text !== undefined ? String(body.tolerance_text || '').trim().slice(0, 200) || null : existing.tolerance_text,
        toleranceDays,
        body.contractual_exclusions !== undefined
          ? String(body.contractual_exclusions || '').trim().slice(0, 500)
          : existing.contractual_exclusions,
        penRuleType,
        body.penalty_formula_text ? String(body.penalty_formula_text).trim().slice(0, 300) : existing.penalty_formula_text,
        penaltyMultiplier === undefined ? existing.penalty_multiplier : penaltyMultiplier,
        verificationStatus,
        body.verification_note !== undefined ? String(body.verification_note || '').trim().slice(0, 400) || null : existing.verification_note,
        body.effective_date && isIsoDate(body.effective_date) ? String(body.effective_date).trim() : existing.effective_date,
        req.user?.name || 'Admin',
        nowIso,
        kpiCode
      ]
    );

    await writeAuditLog(
      req,
      'UPDATE_KPI_RULE',
      'vendor_kpi_rule',
      kpiCode,
      `Updated KPI rule ${kpiCode} (status=${verificationStatus}, target=${targetValue ?? existing.target_value})`
    );

    res.json({ success: true, message: `Aturan KPI ${kpiCode} berhasil diperbarui.` });
  } catch (err: any) {
    console.error('Update KPI rule error:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui aturan KPI.' });
  }
});

// 7. POST /penalties/verify — Verify, apply, or waive penalty record (Admin / Coordinator)
router.post('/penalties/verify', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const {
      scope_code,
      kpi_code,
      evaluation_period_key,
      status,
      estimated_amount,
      verified_amount,
      applied_amount,
      notes
    } = req.body || {};

    if (!scope_code || !VALID_SCOPES.has(String(scope_code))) {
      res.status(400).json({ success: false, message: 'Scope kontrak tidak valid.' });
      return;
    }
    if (!kpi_code || !evaluation_period_key) {
      res.status(400).json({ success: false, message: 'Kode KPI dan periode evaluasi wajib diisi.' });
      return;
    }
    if (!status || !VALID_PENALTY_STATUSES.has(String(status))) {
      res.status(400).json({ success: false, message: 'Status penalti tidak valid.' });
      return;
    }

    const est = parseOptionalNonNegNumString(estimated_amount);
    const ver = parseOptionalNonNegNumString(verified_amount);
    const app = parseOptionalNonNegNumString(applied_amount);
    if (
      (estimated_amount !== undefined && est === undefined) ||
      (verified_amount !== undefined && ver === undefined) ||
      (applied_amount !== undefined && app === undefined)
    ) {
      res.status(400).json({ success: false, message: 'Nominal penalti harus angka non-negatif.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const actor = req.user?.name || 'Admin';

    const existing = await queryOne<any>(
      'SELECT * FROM vendor_penalty_records WHERE scope_code = ? AND kpi_code = ? AND evaluation_period_key = ?;',
      [scope_code, String(kpi_code).trim(), String(evaluation_period_key).trim()]
    );

    if (existing) {
      await execute(
        `UPDATE vendor_penalty_records
         SET status = ?,
             estimated_amount = ?,
             verified_amount = ?,
             applied_amount = ?,
             notes = ?,
             verified_by = ?,
             verified_at = ?,
             applied_by = ?,
             applied_at = ?,
             updated_at = ?
         WHERE id = ?;`,
        [
          status,
          est === undefined ? existing.estimated_amount : est,
          ver === undefined ? existing.verified_amount : ver,
          app === undefined ? existing.applied_amount : app,
          notes !== undefined ? String(notes || '').trim().slice(0, 500) : existing.notes,
          status === 'verified' || status === 'applied' ? actor : existing.verified_by,
          status === 'verified' || status === 'applied' ? nowIso : existing.verified_at,
          status === 'applied' ? actor : existing.applied_by,
          status === 'applied' ? nowIso : existing.applied_at,
          nowIso,
          existing.id
        ]
      );
    } else {
      await execute(
        `INSERT INTO vendor_penalty_records (
          scope_code, kpi_code, evaluation_period_key, status,
          estimated_amount, verified_amount, applied_amount, notes,
          verified_by, verified_at, applied_by, applied_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          scope_code,
          String(kpi_code).trim(),
          String(evaluation_period_key).trim(),
          status,
          est ?? null,
          ver ?? null,
          app ?? null,
          notes ? String(notes).trim().slice(0, 500) : null,
          status === 'verified' || status === 'applied' ? actor : null,
          status === 'verified' || status === 'applied' ? nowIso : null,
          status === 'applied' ? actor : null,
          status === 'applied' ? nowIso : null,
          nowIso
        ]
      );
    }

    await writeAuditLog(
      req,
      'VERIFY_VENDOR_PENALTY',
      'vendor_penalty_record',
      `${kpi_code}:${evaluation_period_key}`,
      `Updated penalty status to ${status} for ${kpi_code} (${evaluation_period_key})`
    );

    res.json({ success: true, message: 'Status penalti vendor berhasil diperbarui.' });
  } catch (err: any) {
    console.error('Verify penalty error:', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan verifikasi penalti.' });
  }
});

// 8. POST /corrective-actions — Create corrective action (Admin / Coordinator)
router.post('/corrective-actions', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await ensureVendorKpiMasterSeeded();
    const {
      scope_code,
      kpi_code,
      unit_code,
      incident_date,
      source_ticket_id,
      source_ticket_number,
      root_cause,
      corrective_action,
      pic,
      due_date,
      status
    } = req.body || {};

    if (!scope_code || !VALID_SCOPES.has(String(scope_code))) {
      res.status(400).json({ success: false, message: 'Scope kontrak tidak valid.' });
      return;
    }
    if (!kpi_code || !root_cause || !corrective_action || !pic || !isIsoDate(incident_date) || !isIsoDate(due_date)) {
      res.status(400).json({ success: false, message: 'Lengkapi KPI, tanggal insiden, akar masalah, tindakan korektif, PIC, dan tenggat.' });
      return;
    }

    const scopeRow = await queryOne<{ vendor_name: string }>(
      'SELECT vendor_name FROM vendor_contract_scopes WHERE scope_code = ?;',
      [scope_code]
    );
    const ruleRow = await queryOne<{ kpi_name: string }>(
      'SELECT kpi_name FROM vendor_kpi_rules WHERE kpi_code = ?;',
      [String(kpi_code).trim()]
    );
    if (!scopeRow || !ruleRow) {
      res.status(404).json({ success: false, message: 'Scope atau aturan KPI tidak ditemukan.' });
      return;
    }

    let resolvedTicketId: number | null = null;
    let resolvedTicketNumber: string | null = source_ticket_number ? String(source_ticket_number).trim().slice(0, 60) : null;
    if (source_ticket_id) {
      const tid = parseInt(String(source_ticket_id), 10);
      if (Number.isInteger(tid) && tid > 0) {
        const tRow = await queryOne<{ id: number; ticket_number: string }>(
          'SELECT id, ticket_number FROM tickets WHERE id = ?;',
          [tid]
        );
        if (tRow) {
          resolvedTicketId = tRow.id;
          resolvedTicketNumber = tRow.ticket_number;
        }
      }
    } else if (resolvedTicketNumber) {
      const tRow = await queryOne<{ id: number; ticket_number: string }>(
        'SELECT id, ticket_number FROM tickets WHERE ticket_number = ?;',
        [resolvedTicketNumber]
      );
      if (tRow) {
        resolvedTicketId = tRow.id;
        resolvedTicketNumber = tRow.ticket_number;
      }
    }

    const cleanStatus = status && VALID_ACTION_STATUSES.has(String(status)) ? String(status) : 'Open';
    const nowIso = new Date().toISOString();

    const inserted = await queryOne<{ id: number }>(
      `INSERT INTO vendor_corrective_actions (
        scope_code, vendor_name, kpi_code, kpi_name, unit_code,
        incident_date, source_ticket_id, source_ticket_number,
        root_cause, corrective_action, pic, due_date, status, closed_at,
        created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id;`,
      [
        scope_code,
        scopeRow.vendor_name,
        String(kpi_code).trim(),
        ruleRow.kpi_name,
        unit_code ? String(unit_code).trim().slice(0, 60) : null,
        String(incident_date).trim(),
        resolvedTicketId,
        resolvedTicketNumber,
        String(root_cause).trim().slice(0, 600),
        String(corrective_action).trim().slice(0, 800),
        String(pic).trim().slice(0, 120),
        String(due_date).trim(),
        cleanStatus,
        cleanStatus === 'Closed' ? nowIso : null,
        req.user?.name || 'Admin',
        nowIso,
        nowIso
      ]
    );

    await writeAuditLog(
      req,
      'CREATE_CORRECTIVE_ACTION',
      'vendor_corrective_action',
      String(inserted?.id || ''),
      `Created corrective action for ${kpi_code} (${scope_code})`
    );

    res.status(201).json({ success: true, id: inserted?.id, message: 'Tindakan korektif berhasil ditambahkan.' });
  } catch (err: any) {
    console.error('Create corrective action error:', err);
    res.status(500).json({ success: false, message: 'Gagal menambahkan tindakan korektif.' });
  }
});

// 9. PATCH /corrective-actions/:id — Update corrective action (Admin / Coordinator)
router.patch('/corrective-actions/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'ID tindakan korektif tidak valid.' });
      return;
    }

    const existing = await queryOne<any>('SELECT * FROM vendor_corrective_actions WHERE id = ?;', [id]);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Tindakan korektif tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const nextStatus =
      body.status && VALID_ACTION_STATUSES.has(String(body.status)) ? String(body.status) : existing.status;
    const nowIso = new Date().toISOString();

    await execute(
      `UPDATE vendor_corrective_actions
       SET unit_code = ?,
           incident_date = ?,
           root_cause = ?,
           corrective_action = ?,
           pic = ?,
           due_date = ?,
           status = ?,
           closed_at = ?,
           updated_at = ?
       WHERE id = ?;`,
      [
        body.unit_code !== undefined ? String(body.unit_code || '').trim().slice(0, 60) || null : existing.unit_code,
        body.incident_date && isIsoDate(body.incident_date) ? String(body.incident_date).trim() : existing.incident_date,
        body.root_cause ? String(body.root_cause).trim().slice(0, 600) : existing.root_cause,
        body.corrective_action ? String(body.corrective_action).trim().slice(0, 800) : existing.corrective_action,
        body.pic ? String(body.pic).trim().slice(0, 120) : existing.pic,
        body.due_date && isIsoDate(body.due_date) ? String(body.due_date).trim() : existing.due_date,
        nextStatus,
        nextStatus === 'Closed' ? existing.closed_at || nowIso : null,
        nowIso,
        id
      ]
    );

    await writeAuditLog(
      req,
      'UPDATE_CORRECTIVE_ACTION',
      'vendor_corrective_action',
      String(id),
      `Updated corrective action #${id} (status=${nextStatus})`
    );

    res.json({ success: true, message: 'Tindakan korektif berhasil diperbarui.' });
  } catch (err: any) {
    console.error('Update corrective action error:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui tindakan korektif.' });
  }
});

// 10. DELETE /corrective-actions/:id — Delete corrective action (Admin / Coordinator)
router.delete('/corrective-actions/:id', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'ID tindakan korektif tidak valid.' });
      return;
    }

    const existing = await queryOne<{ id: number; kpi_code: string }>(
      'SELECT id, kpi_code FROM vendor_corrective_actions WHERE id = ?;',
      [id]
    );
    if (!existing) {
      res.status(404).json({ success: false, message: 'Tindakan korektif tidak ditemukan.' });
      return;
    }

    await execute('DELETE FROM vendor_corrective_actions WHERE id = ?;', [id]);
    await writeAuditLog(
      req,
      'DELETE_CORRECTIVE_ACTION',
      'vendor_corrective_action',
      String(id),
      `Deleted corrective action #${id} (${existing.kpi_code})`
    );

    res.json({ success: true, message: 'Tindakan korektif berhasil dihapus.' });
  } catch (err: any) {
    console.error('Delete corrective action error:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus tindakan korektif.' });
  }
});

export default router;
