import { queryAll, queryOne } from '../db.js';
import {
  ensureVendorKpiMasterSeeded,
  NORMALIZED_KPI_CATEGORIES,
  NormalizedKpiCategory,
  VendorScopeCode
} from './vendorKpiConfig.js';

export type KpiStatus =
  | 'Compliant'
  | 'At Limit'
  | 'Breached'
  | 'In Progress'
  | 'Not Due'
  | 'Not Applicable'
  | 'No Data'
  | 'Unverified';

export interface SupportingTicketItem {
  id: number;
  ticketNumber: string;
  unitName: string;
  problemDate: string;
  problemTime: string;
  closeDate: string | null;
  closeTime: string | null;
  coordinatorCategory: string | null;
  isEntrapment: number;
  entrapmentDurationMinutes: number | null;
  downtimeHours: number | null;
  lastPmDate: string | null;
  daysSinceMaintenance: number | null;
  problemDetailText: string;
}

export interface ContractScopeRow {
  id: number;
  scope_code: VendorScopeCode;
  vendor_name: string;
  vendor_key: 'APEX' | 'VERTEX' | 'KINETIX';
  equipment_type: 'Elevator' | 'Eskalator';
  scope_label: string;
  contract_unit_count: number;
  contract_start_date: string;
  contract_end_date: string;
  monthly_unit_rate: string | null;
  avg_monthly_unit_rate: string | null;
  total_contract_value: string | null;
  operating_hours_per_day: string | null;
  operating_hours_verified: number;
  contract_version: string;
  effective_date: string;
  notes: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface KpiRuleRow {
  id: number;
  kpi_code: string;
  scope_code: VendorScopeCode;
  vendor_key: 'APEX' | 'VERTEX' | 'KINETIX';
  equipment_type: 'Elevator' | 'Eskalator';
  kpi_name: string;
  kpi_category: NormalizedKpiCategory;
  contractual_description: string;
  methodology: string;
  evaluation_frequency: 'Monthly' | 'Quarterly' | 'Semiannual' | 'Yearly' | 'Unverified';
  penalty_evaluation_frequency: 'Monthly' | 'Quarterly' | 'Semiannual' | 'Yearly' | 'Unverified';
  target_type: 'maximum' | 'minimum' | 'zero_tolerance' | 'schedule';
  target_value: string | null;
  target_display: string;
  target_unit: string;
  tolerance_text: string | null;
  tolerance_days: number | null;
  applicable_unit_count: number | null;
  calculation_method: string;
  data_source: string;
  contractual_exclusions: string | null;
  penalty_rule_type: string;
  penalty_formula_text: string;
  penalty_multiplier: string | null;
  contract_reference: string | null;
  verification_status: 'verified' | 'unverified';
  verification_note: string | null;
  effective_date: string;
  sort_order: number;
  updated_by: string | null;
  updated_at: string;
}

export interface KpiRecordRow {
  id: number;
  scope_code: VendorScopeCode;
  kpi_code: string;
  period_year: number;
  period_month: number | null;
  period_quarter: number | null;
  period_half: number | null;
  unit_code: string | null;
  record_type: string;
  actual_value: string | null;
  target_count: number | null;
  planned_date: string | null;
  actual_date: string | null;
  expiry_date: string | null;
  application_date: string | null;
  working_hours_segment: string | null;
  has_hard_copy: number | null;
  has_soft_copy: number | null;
  is_excluded: number;
  exclusion_reason: string | null;
  status_override: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface PenaltyRecordRow {
  id: number;
  scope_code: VendorScopeCode;
  kpi_code: string;
  evaluation_period_key: string;
  status: 'estimated' | 'verified' | 'applied' | 'waived';
  estimated_amount: string | null;
  verified_amount: string | null;
  applied_amount: string | null;
  notes: string | null;
  verified_by: string | null;
  verified_at: string | null;
  applied_by: string | null;
  applied_at: string | null;
  updated_at: string;
}

export interface CorrectiveActionRow {
  id: number;
  scope_code: VendorScopeCode;
  vendor_name: string;
  kpi_code: string;
  kpi_name: string;
  unit_code: string | null;
  incident_date: string;
  source_ticket_id: number | null;
  source_ticket_number: string | null;
  root_cause: string;
  corrective_action: string;
  pic: string;
  due_date: string;
  status: 'Open' | 'In Progress' | 'Overdue' | 'Closed';
  closed_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface TicketDbRow {
  id: number;
  ticket_number: string;
  problem_date: string;
  problem_time: string;
  close_date: string | null;
  close_time: string | null;
  unit_type: string;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  coordinator_category: string | null;
  approval_status: string;
  status: string;
  is_entrapment: number | null;
  entrapment_duration: string | null;
  last_pm_date: string | null;
  problem_detail_text: string;
}

interface PmDbRow {
  id: number;
  report_number: string;
  pm_date: string;
  unit_type: string;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  approval_status: string;
}

interface PmScheduleDbRow {
  id: number;
  unit_id: number;
  unit_name: string;
  vendor_name: string;
  unit_type: string;
  period_year: number;
  period_month: number;
  planned_date: string;
  pm_type: string | null;
  is_excluded: number;
  exclusion_reason: string | null;
  notes: string | null;
}

interface PartDbRow {
  id: number;
  report_number: string;
  replacement_date: string;
  unit_type: string;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  approval_status: string;
}

interface UnitDbRow {
  id: number;
  name: string;
  unit_type: string;
  vendor_name: string;
  is_active: number;
}

export interface PenaltyCalculationResult {
  applicable: boolean;
  status: 'none' | 'estimated' | 'verified' | 'applied' | 'waived' | 'pending_calculation';
  evaluationPeriodKey: string;
  formulaText: string;
  estimatedAmount: number | null;
  verifiedAmount: number | null;
  appliedAmount: number | null;
  pendingReason: string | null;
  basisSummary: string;
  notes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  appliedBy: string | null;
  appliedAt: string | null;
}

export interface EvaluatedKpiItem {
  kpiCode: string;
  scopeCode: VendorScopeCode;
  vendorName: string;
  equipmentType: 'Elevator' | 'Eskalator';
  kpiName: string;
  kpiCategory: NormalizedKpiCategory;
  evaluationFrequency: string;
  penaltyEvaluationFrequency: string;
  evaluationPeriodLabel: string;
  evaluationPeriodKey: string;
  actualNumeric: number | null;
  actualDisplay: string;
  targetNumeric: number | null;
  targetDisplay: string;
  targetUnit: string;
  deviationDisplay: string;
  status: KpiStatus;
  statusReason: string;
  verificationStatus: 'verified' | 'unverified';
  verificationNote: string | null;
  contractualDescription: string;
  methodology: string;
  calculationMethod: string;
  toleranceText: string | null;
  contractualExclusions: string | null;
  excludedCount: number;
  dataSource: string;
  dataAvailability: 'Available' | 'Partial' | 'Missing';
  contractReference: string | null;
  affectedUnits: string[];
  uniqueAffectedUnitCount: number;
  supportingTickets: SupportingTicketItem[];
  supplementalRecordCount: number;
  penalty: PenaltyCalculationResult;
  extraMetrics?: Record<string, any>;
  monthlyStatuses?: Array<{
    month: number;
    label: string;
    status: KpiStatus;
    actualDisplay: string;
  }>;
  breachedMonthsCount?: number;
  evaluatedMonthsCount?: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getWibTodayParts(): { year: number; month: number; day: number; iso: string } {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d, iso };
}

function normalizeScopeFromVendorAndType(vendorName: string, unitType: string): VendorScopeCode | null {
  const v = (vendorName || '').trim().toUpperCase();
  const isEsc = (unitType || '').toLowerCase().includes('esk') || (unitType || '').toLowerCase().includes('esc');
  if (v.includes('APEX') && !isEsc) return 'apex-elevator';
  if (v.includes('VERTEX') && !isEsc) return 'vertex-elevator';
  if (v.includes('KINETIX') && !isEsc) return 'kinetix-elevator';
  if (isEsc) return 'kinetix-escalator';
  return null;
}

function normalizeIsoDate(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }
  return trimmed.slice(0, 10);
}

function parseNumberOrNull(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(String(val).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function parseMinutesFromText(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase();
  const hmMatch = cleaned.match(/(\d+)\s*(?:jam|h|hr)\s*(\d+)?/);
  if (hmMatch) {
    const hrs = Number(hmMatch[1]);
    const mins = hmMatch[2] ? Number(hmMatch[2]) : 0;
    return hrs * 60 + mins;
  }
  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  return Number(numMatch[1]);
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

function diffCalendarDays(startIso: string | null | undefined, endIso: string | null | undefined): number | null {
  if (!startIso || !endIso) return null;
  const a = startIso.trim().slice(0, 10);
  const b = endIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) return null;
  const t1 = Date.parse(`${a}T00:00:00Z`);
  const t2 = Date.parse(`${b}T00:00:00Z`);
  if (isNaN(t1) || isNaN(t2)) return null;
  return Math.round((t2 - t1) / 86400000);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getMonthRange(year: number, month: number): { start: string; end: string } {
  const mm = String(month).padStart(2, '0');
  const lastDay = String(daysInMonth(year, month)).padStart(2, '0');
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${lastDay}`
  };
}

function getQuarterFromMonth(month: number): number {
  return Math.ceil(month / 3);
}

function getHalfFromMonth(month: number): number {
  return month <= 6 ? 1 : 2;
}

function isEvaluatedStatus(status: KpiStatus): boolean {
  return status === 'Compliant' || status === 'At Limit' || status === 'Breached';
}

function isCompliantStatus(status: KpiStatus): boolean {
  return status === 'Compliant' || status === 'At Limit';
}

function toSupportingTicket(t: TicketDbRow, daysSinceMaintenance: number | null = null): SupportingTicketItem {
  const durMin = calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time);
  return {
    id: t.id,
    ticketNumber: t.ticket_number,
    unitName: t.unit_name,
    problemDate: t.problem_date,
    problemTime: t.problem_time,
    closeDate: t.close_date,
    closeTime: t.close_time,
    coordinatorCategory: t.coordinator_category,
    isEntrapment: Number(t.is_entrapment || 0),
    entrapmentDurationMinutes: parseMinutesFromText(t.entrapment_duration),
    downtimeHours: durMin !== null ? Number((durMin / 60).toFixed(2)) : null,
    lastPmDate: t.last_pm_date,
    daysSinceMaintenance,
    problemDetailText: t.problem_detail_text
  };
}

function isApprovedBreakdown(t: TicketDbRow): boolean {
  return (
    t.approval_status === 'Approved' &&
    String(t.coordinator_category || '').trim().toLowerCase() === 'breakdown'
  );
}

function isApprovedExternal(t: TicketDbRow): boolean {
  const cat = String(t.coordinator_category || '').trim().toLowerCase();
  return t.approval_status === 'Approved' && (cat === 'eksternal' || cat === 'external');
}

function isApprovedInconvenience(t: TicketDbRow): boolean {
  return (
    t.approval_status === 'Approved' &&
    String(t.coordinator_category || '').trim().toLowerCase() === 'inconvenience'
  );
}

function isApprovedEntrapment(t: TicketDbRow): boolean {
  return (
    t.approval_status === 'Approved' &&
    Number(t.is_entrapment || 0) === 1 &&
    !isApprovedExternal(t)
  );
}

function formatEvaluationPeriodKey(freq: string, year: number, month: number): { key: string; label: string } {
  const mm = String(month).padStart(2, '0');
  if (freq === 'Yearly') {
    return { key: `${year}-Y`, label: `Yearly (${year})` };
  }
  if (freq === 'Semiannual') {
    const h = getHalfFromMonth(month);
    return { key: `${year}-H${h}`, label: h === 1 ? `H1 ${year} (Jan–Jun)` : `H2 ${year} (Jul–Dec)` };
  }
  if (freq === 'Quarterly') {
    const q = getQuarterFromMonth(month);
    return { key: `${year}-Q${q}`, label: `Q${q} ${year}` };
  }
  if (freq === 'Unverified') {
    return { key: `${year}-${mm}`, label: `Unverified Period (${MONTH_NAMES[month - 1]} ${year})` };
  }
  return { key: `${year}-${mm}`, label: `${MONTH_NAMES[month - 1]} ${year}` };
}

function computePenaltyForKpi(params: {
  rule: KpiRuleRow;
  scope: ContractScopeRow;
  status: KpiStatus;
  evaluationPeriodKey: string;
  excessCount: number;
  applicableCount: number;
  uniqueUnitsCount: number;
  lateDays: number;
  availabilityDeficitRatio: number;
  eligibleOperatingHours: number;
  savedPenaltyMap: Map<string, PenaltyRecordRow>;
}): PenaltyCalculationResult {
  const {
    rule,
    scope,
    status,
    evaluationPeriodKey,
    excessCount,
    applicableCount,
    uniqueUnitsCount,
    lateDays,
    availabilityDeficitRatio,
    eligibleOperatingHours,
    savedPenaltyMap
  } = params;

  const savedKey = `${scope.scope_code}::${rule.kpi_code}::${evaluationPeriodKey}`;
  const saved = savedPenaltyMap.get(savedKey);

  // If unverified rule -> never compute estimated penalty automatically
  if (rule.verification_status === 'unverified') {
    return {
      applicable: false,
      status: 'pending_calculation',
      evaluationPeriodKey,
      formulaText: rule.penalty_formula_text,
      estimatedAmount: null,
      verifiedAmount: saved ? parseNumberOrNull(saved.verified_amount) : null,
      appliedAmount: saved ? parseNumberOrNull(saved.applied_amount) : null,
      pendingReason: rule.verification_note || 'Rule or penalty formula requires contract verification before calculation.',
      basisSummary: 'Held pending contract verification',
      notes: saved?.notes || null,
      verifiedBy: saved?.verified_by || null,
      verifiedAt: saved?.verified_at || null,
      appliedBy: saved?.applied_by || null,
      appliedAt: saved?.applied_at || null
    };
  }

  if (status !== 'Breached') {
    return {
      applicable: false,
      status: 'none',
      evaluationPeriodKey,
      formulaText: rule.penalty_formula_text,
      estimatedAmount: 0,
      verifiedAmount: saved ? parseNumberOrNull(saved.verified_amount) : null,
      appliedAmount: saved ? parseNumberOrNull(saved.applied_amount) : null,
      pendingReason: null,
      basisSummary: 'Within contractual target — no penalty',
      notes: saved?.notes || null,
      verifiedBy: saved?.verified_by || null,
      verifiedAt: saved?.verified_at || null,
      appliedBy: saved?.applied_by || null,
      appliedAt: saved?.applied_at || null
    };
  }

  const monthlyUnitRate = parseNumberOrNull(scope.monthly_unit_rate);
  const avgMonthlyUnitRate = parseNumberOrNull(scope.avg_monthly_unit_rate) ?? monthlyUnitRate;
  const totalContractValue = parseNumberOrNull(scope.total_contract_value);
  const mult = parseNumberOrNull(rule.penalty_multiplier) ?? 0;

  let estimated: number | null = null;
  let pendingReason: string | null = null;
  let basisSummary = '';

  switch (rule.penalty_rule_type) {
    case 'excess_x_avg_unit_rate_pct': {
      const qty = Math.max(0, excessCount);
      basisSummary = `${qty} excess incident(s) × ${(mult * 100).toFixed(0)}% avg monthly unit rate`;
      if (avgMonthlyUnitRate === null || avgMonthlyUnitRate <= 0) {
        pendingReason = 'Average monthly unit contract rate not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(qty * avgMonthlyUnitRate * mult));
      }
      break;
    }
    case 'excess_x_monthly_unit_rate_pct':
    case 'per_excess_incident': {
      const qty = Math.max(0, excessCount);
      basisSummary = `${qty} excess incident(s) × ${(mult * 100).toFixed(0)}% monthly unit rate`;
      if (monthlyUnitRate === null || monthlyUnitRate <= 0) {
        pendingReason = 'Monthly unit contract rate not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(qty * monthlyUnitRate * mult));
      }
      break;
    }
    case 'count_x_monthly_unit_rate_pct':
    case 'per_breach':
    case 'per_missed_unit': {
      const qty = Math.max(0, applicableCount);
      basisSummary = `${qty} applicable incident(s) × ${(mult * 100).toFixed(0)}% monthly unit rate`;
      if (monthlyUnitRate === null || monthlyUnitRate <= 0) {
        pendingReason = 'Monthly unit contract rate not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(qty * monthlyUnitRate * mult));
      }
      break;
    }
    case 'unique_units_x_monthly_unit_rate_pct': {
      const qty = Math.max(0, uniqueUnitsCount);
      basisSummary = `${qty} unique affected unit(s) × ${(mult * 100).toFixed(0)}% monthly unit rate`;
      if (monthlyUnitRate === null || monthlyUnitRate <= 0) {
        pendingReason = 'Monthly unit contract rate not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(qty * monthlyUnitRate * mult));
      }
      break;
    }
    case 'fixed_per_incident':
    case 'fixed_per_late_item': {
      const qty = Math.max(0, applicableCount);
      basisSummary = `${qty} applicable item(s) × Rp${Math.round(mult).toLocaleString('id-ID')}`;
      estimated = Math.max(0, Math.round(qty * mult));
      break;
    }
    case 'availability_shortfall': {
      const deficit = Math.max(0, availabilityDeficitRatio);
      const monthlyFee = totalContractValue ? totalContractValue / 12 : (monthlyUnitRate || 0) * scope.contract_unit_count;
      if (eligibleOperatingHours <= 0 || scope.operating_hours_verified !== 1) {
        basisSummary = `${(deficit * 100).toFixed(2)}% shortfall`;
        pendingReason = 'Verified contractual operating hours required before computing availability penalty.';
      } else if (mult > 0 && mult <= 1 && monthlyFee > 0) {
        const steps = Math.max(1, Math.ceil((deficit * 100) / 0.5));
        basisSummary = `${(deficit * 100).toFixed(2)}% shortfall (${steps} step × ${(mult * 100).toFixed(0)}% monthly fee)`;
        estimated = Math.max(0, Math.round(steps * mult * monthlyFee));
      } else {
        basisSummary = `${(deficit * 100).toFixed(2)}% deficit × ${eligibleOperatingHours.toFixed(1)}h × Rp${Math.round(mult).toLocaleString('id-ID')}`;
        estimated = Math.max(0, Math.round(deficit * eligibleOperatingHours * mult));
      }
      break;
    }
    case 'late_days_x_contract_value_pct': {
      const days = Math.max(1, lateDays);
      basisSummary = `${days} late day(s) × ${(mult * 100).toFixed(2)}% total contract value`;
      if (totalContractValue === null || totalContractValue <= 0) {
        pendingReason = 'Total contract value not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(days * mult * totalContractValue));
      }
      break;
    }
    case 'count_x_contract_value_pct': {
      const qty = Math.max(0, applicableCount);
      basisSummary = `${qty} noncompliance case(s) × ${(mult * 100).toFixed(2)}% total contract value`;
      if (totalContractValue === null || totalContractValue <= 0) {
        pendingReason = 'Total contract value not configured in Contract Settings.';
      } else {
        estimated = Math.max(0, Math.round(qty * mult * totalContractValue));
      }
      break;
    }
    default: {
      pendingReason = rule.penalty_formula_text || 'Contract penalty formula requires verification.';
      basisSummary = 'Formula pending contract confirmation';
      break;
    }
  }

  const verifiedAmount = saved ? parseNumberOrNull(saved.verified_amount) : null;
  const appliedAmount = saved ? parseNumberOrNull(saved.applied_amount) : null;

  let finalStatus: PenaltyCalculationResult['status'] = pendingReason ? 'pending_calculation' : 'estimated';
  if (saved) {
    if (saved.status === 'applied') finalStatus = 'applied';
    else if (saved.status === 'verified') finalStatus = 'verified';
    else if (saved.status === 'waived') finalStatus = 'waived';
  }

  return {
    applicable: true,
    status: finalStatus,
    evaluationPeriodKey,
    formulaText: rule.penalty_formula_text,
    estimatedAmount: estimated,
    verifiedAmount,
    appliedAmount,
    pendingReason: finalStatus === 'verified' || finalStatus === 'applied' || finalStatus === 'waived' ? null : pendingReason,
    basisSummary,
    notes: saved?.notes || null,
    verifiedBy: saved?.verified_by || null,
    verifiedAt: saved?.verified_at || null,
    appliedBy: saved?.applied_by || null,
    appliedAt: saved?.applied_at || null
  };
}

interface ScopeEvalContext {
  scope: ContractScopeRow;
  activeUnitCount: number;
  unitNames: string[];
  tickets: TicketDbRow[];
  pmReports: PmDbRow[];
  pmSchedules: PmScheduleDbRow[];
  partReplacements: PartDbRow[];
  records: KpiRecordRow[];
  savedPenaltyMap: Map<string, PenaltyRecordRow>;
  year: number;
  month: number;
  todayIso: string;
}

function evaluateSingleRuleForMonth(rule: KpiRuleRow, ctx: ScopeEvalContext): EvaluatedKpiItem {
  const { scope, activeUnitCount, tickets, pmReports, pmSchedules, records, savedPenaltyMap, year, month, todayIso } = ctx;
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  const { key: periodKey, label: periodLabel } = formatEvaluationPeriodKey(rule.evaluation_frequency, year, month);
  const quarter = getQuarterFromMonth(month);
  const half = getHalfFromMonth(month);

  // Determine contract window bounds for annual cumulative checks
  const contractStart = scope.contract_start_date && scope.contract_start_date.startsWith(String(year))
    ? scope.contract_start_date
    : `${year}-01-01`;
  const contractEnd = scope.contract_end_date && scope.contract_end_date.startsWith(String(year))
    ? scope.contract_end_date
    : `${year}-12-31`;
  const reportingCutoff = monthEnd < contractEnd ? monthEnd : contractEnd;
  const isPeriodComplete = reportingCutoff >= contractEnd || month === 12;

  const monthTickets = tickets.filter(t => {
    const d = normalizeIsoDate(t.problem_date);
    return d >= monthStart && d <= monthEnd;
  });
  const ytdTickets = tickets.filter(t => {
    const d = normalizeIsoDate(t.problem_date);
    return d >= contractStart && d <= reportingCutoff;
  });
  const kpiRecordsAll = records.filter(r => r.kpi_code === rule.kpi_code && r.period_year === year);
  const kpiRecordsMonth = kpiRecordsAll.filter(r => r.period_month === month);
  const kpiRecordsQuarter = kpiRecordsAll.filter(
    r => r.period_quarter === quarter || (r.period_month !== null && getQuarterFromMonth(r.period_month) === quarter)
  );
  const kpiRecordsHalf = kpiRecordsAll.filter(
    r => r.period_half === half || (r.period_month !== null && getHalfFromMonth(r.period_month) === half)
  );

  // Common helper to build final object
  const buildResult = (opts: {
    actualNumeric: number | null;
    actualDisplay: string;
    targetNumeric: number | null;
    targetDisplay?: string;
    deviationDisplay: string;
    status: KpiStatus;
    statusReason: string;
    excludedCount?: number;
    dataAvailability: 'Available' | 'Partial' | 'Missing';
    supportingTickets?: SupportingTicketItem[];
    affectedUnits?: string[];
    uniqueAffectedUnitCount?: number;
    supplementalRecordCount?: number;
    excessCount?: number;
    applicableCount?: number;
    lateDays?: number;
    availabilityDeficitRatio?: number;
    eligibleOperatingHours?: number;
    extraMetrics?: Record<string, any>;
  }): EvaluatedKpiItem => {
    const supporting = opts.supportingTickets || [];
    const derivedUnits = opts.affectedUnits ?? Array.from(new Set(supporting.map(s => s.unitName).filter(Boolean)));
    const uniqueCount = opts.uniqueAffectedUnitCount ?? derivedUnits.length;

    const penalty = computePenaltyForKpi({
      rule,
      scope,
      status: opts.status,
      evaluationPeriodKey: periodKey,
      excessCount: opts.excessCount ?? 0,
      applicableCount: opts.applicableCount ?? 0,
      uniqueUnitsCount: uniqueCount,
      lateDays: opts.lateDays ?? 0,
      availabilityDeficitRatio: opts.availabilityDeficitRatio ?? 0,
      eligibleOperatingHours: opts.eligibleOperatingHours ?? 0,
      savedPenaltyMap
    });

    return {
      kpiCode: rule.kpi_code,
      scopeCode: scope.scope_code,
      vendorName: scope.vendor_name,
      equipmentType: scope.equipment_type,
      kpiName: rule.kpi_name,
      kpiCategory: rule.kpi_category,
      evaluationFrequency: rule.evaluation_frequency,
      penaltyEvaluationFrequency: rule.penalty_evaluation_frequency,
      evaluationPeriodLabel: periodLabel,
      evaluationPeriodKey: periodKey,
      actualNumeric: opts.actualNumeric,
      actualDisplay: opts.actualDisplay,
      targetNumeric: opts.targetNumeric,
      targetDisplay: opts.targetDisplay || rule.target_display,
      targetUnit: rule.target_unit,
      deviationDisplay: opts.deviationDisplay,
      status: opts.status,
      statusReason: opts.statusReason,
      verificationStatus: rule.verification_status,
      verificationNote: rule.verification_note,
      contractualDescription: rule.contractual_description,
      methodology: rule.methodology,
      calculationMethod: rule.calculation_method,
      toleranceText: rule.tolerance_text,
      contractualExclusions: rule.contractual_exclusions,
      excludedCount: opts.excludedCount ?? 0,
      dataSource: rule.data_source,
      dataAvailability: opts.dataAvailability,
      contractReference: rule.contract_reference,
      affectedUnits: derivedUnits,
      uniqueAffectedUnitCount: uniqueCount,
      supportingTickets: supporting,
      supplementalRecordCount: opts.supplementalRecordCount ?? kpiRecordsMonth.length,
      penalty,
      extraMetrics: opts.extraMetrics
    };
  };

  // =========================================================================
  // 1. MONTHLY EQUIPMENT BREAKDOWN: APX-03, VTX-03, KNX-E03
  // =========================================================================
  if (rule.kpi_code === 'APX-03' || rule.kpi_code === 'VTX-03' || rule.kpi_code === 'KNX-E03') {
    const breakdowns = monthTickets.filter(isApprovedBreakdown);
    const externals = monthTickets.filter(isApprovedExternal);
    const actual = breakdowns.length;

    const cap = parseNumberOrNull(rule.target_value) ?? (rule.kpi_code === 'KNX-E03' ? 4 : 2);
    const targetDisplay = rule.target_display || `≤ ${cap} / month`;

    const diff = actual - cap;
    const status: KpiStatus = actual > cap ? 'Breached' : actual === cap ? 'At Limit' : 'Compliant';
    return buildResult({
      actualNumeric: actual,
      actualDisplay: `${actual} incident${actual === 1 ? '' : 's'}`,
      targetNumeric: cap,
      targetDisplay,
      deviationDisplay: diff > 0 ? `+${diff} over limit` : diff === 0 ? 'At limit (0 left)' : `${Math.abs(diff)} below limit`,
      status,
      statusReason:
        status === 'Breached'
          ? `Exceeded monthly cap of ${cap} by ${diff} breakdown(s).`
          : status === 'At Limit'
          ? `Reached exact monthly allowance (${cap}/${cap}).`
          : `${actual} of ${cap} allowed monthly breakdowns.`,
      excludedCount: externals.length,
      dataAvailability: 'Available',
      supportingTickets: breakdowns.map(t => toSupportingTicket(t)),
      excessCount: Math.max(0, diff),
      applicableCount: actual
    });
  }

  // =========================================================================
  // 2. EVACUATION DURATION BREACH: APX-04, VTX-04, KNX-L04
  // =========================================================================
  if (rule.kpi_code === 'APX-04' || rule.kpi_code === 'VTX-04' || rule.kpi_code === 'KNX-L04') {
    const thresholdMin = parseNumberOrNull(rule.target_value) ?? 30;
    const entrapments = monthTickets.filter(isApprovedEntrapment);
    const manualBreaches = kpiRecordsMonth.filter(r => r.is_excluded !== 1);

    const breachTickets = entrapments.filter(t => {
      const mins = parseMinutesFromText(t.entrapment_duration);
      if (mins === null) return false;
      return mins > thresholdMin;
    });
    const manualBreachCount = manualBreaches.filter(r => {
      const mins = parseNumberOrNull(r.actual_value);
      if (mins === null) return r.status_override === 'Breached';
      return mins > thresholdMin;
    }).length;

    const missingDurationOnTickets = entrapments.filter(t => parseMinutesFromText(t.entrapment_duration) === null);
    const totalBreaches = breachTickets.length + manualBreachCount;

    if (missingDurationOnTickets.length > 0 && totalBreaches === 0) {
      return buildResult({
        actualNumeric: null,
        actualDisplay: 'No Data (duration missing)',
        targetNumeric: 0,
        deviationDisplay: `${missingDurationOnTickets.length} entrapment(s) missing duration`,
        status: 'No Data',
        statusReason: 'Entrapment ticket exists without recorded evacuation minutes.',
        dataAvailability: 'Partial',
        supportingTickets: entrapments.map(t => toSupportingTicket(t)),
        supplementalRecordCount: manualBreaches.length
      });
    }

    const status: KpiStatus = totalBreaches > 0 ? 'Breached' : 'Compliant';
    return buildResult({
      actualNumeric: totalBreaches,
      actualDisplay: `${totalBreaches} breach${totalBreaches === 1 ? '' : 'es'}`,
      targetNumeric: 0,
      deviationDisplay: totalBreaches > 0 ? `+${totalBreaches} over 0` : '0 breaches',
      status,
      statusReason:
        totalBreaches > 0
          ? `${totalBreaches} entrapment rescue(s) exceeded ${thresholdMin} min SLA.`
          : entrapments.length === 0
          ? 'No entrapment incidents in period.'
          : `All ${entrapments.length} entrapment rescue(s) completed within ${thresholdMin} min.`,
      dataAvailability: 'Available',
      supportingTickets: (breachTickets.length > 0 ? breachTickets : entrapments).map(t => toSupportingTicket(t)),
      supplementalRecordCount: manualBreaches.length,
      applicableCount: totalBreaches,
      excessCount: totalBreaches
    });
  }

  // =========================================================================
  // 3. REPEATED BREAKDOWN WITHIN 14 DAYS (KINETIX LIFT): KNX-L02
  // =========================================================================
  if (rule.kpi_code === 'KNX-L02') {
    const windowDays = rule.tolerance_days ?? 14;
    const monthBreakdowns = monthTickets.filter(isApprovedBreakdown);
    const allBreakdowns = tickets.filter(isApprovedBreakdown);
    const approvedPms = pmReports.filter(p => p.approval_status === 'Approved');

    const repeated: SupportingTicketItem[] = [];
    for (const t of monthBreakdowns) {
      let minDays: number | null = null;
      for (const prev of allBreakdowns) {
        if (prev.id === t.id || prev.unit_id !== t.unit_id) continue;
        const refDate = prev.close_date || prev.problem_date;
        const d = diffCalendarDays(refDate, t.problem_date);
        if (d !== null && d >= 0 && d <= windowDays) {
          if (minDays === null || d < minDays) minDays = d;
        }
      }
      for (const pm of approvedPms) {
        if (pm.unit_id !== t.unit_id) continue;
        const d = diffCalendarDays(pm.pm_date, t.problem_date);
        if (d !== null && d >= 0 && d <= windowDays) {
          if (minDays === null || d < minDays) minDays = d;
        }
      }
      if (t.last_pm_date) {
        const d = diffCalendarDays(t.last_pm_date, t.problem_date);
        if (d !== null && d >= 0 && d <= windowDays) {
          if (minDays === null || d < minDays) minDays = d;
        }
      }

      if (minDays !== null) {
        repeated.push(toSupportingTicket(t, minDays));
      }
    }

    const actual = repeated.length;
    const status: KpiStatus = actual > 0 ? 'Breached' : 'Compliant';
    return buildResult({
      actualNumeric: actual,
      actualDisplay: `${actual} incident${actual === 1 ? '' : 's'}`,
      targetNumeric: 0,
      deviationDisplay: actual > 0 ? `+${actual} recurring (≤${windowDays}d)` : '0 recurring',
      status,
      statusReason:
        actual > 0
          ? `${actual} breakdown(s) recurred within ${windowDays} calendar days of prior repair or PM.`
          : `No repeated breakdowns within ${windowDays} days in ${MONTH_NAMES[month - 1]} ${year}.`,
      dataAvailability: 'Available',
      supportingTickets: repeated,
      applicableCount: actual,
      excessCount: actual
    });
  }

  // =========================================================================
  // 4. POST-MAINTENANCE BREAKDOWN 0–10 DAYS (KINETIX ESC): KNX-E04
  // =========================================================================
  if (rule.kpi_code === 'KNX-E04') {
    const windowDays = rule.tolerance_days ?? 10;
    const monthBreakdowns = monthTickets.filter(isApprovedBreakdown);
    const approvedPms = pmReports.filter(p => p.approval_status === 'Approved');

    const postPmEvents: SupportingTicketItem[] = [];
    let withPmRefCount = 0;

    for (const t of monthBreakdowns) {
      let bestDays: number | null = null;
      if (t.last_pm_date) {
        const d = diffCalendarDays(t.last_pm_date, t.problem_date);
        if (d !== null && d >= 0) {
          withPmRefCount++;
          bestDays = d;
        }
      }
      for (const pm of approvedPms) {
        if (pm.unit_id !== t.unit_id) continue;
        const d = diffCalendarDays(pm.pm_date, t.problem_date);
        if (d !== null && d >= 0) {
          if (bestDays === null || d < bestDays) bestDays = d;
        }
      }
      if (bestDays !== null && bestDays >= 0 && bestDays <= windowDays) {
        postPmEvents.push(toSupportingTicket(t, bestDays));
      }
    }

    const incidentCount = postPmEvents.length;
    const uniqueUnits = Array.from(new Set(postPmEvents.map(e => e.unitName)));
    const uniqueUnitCount = uniqueUnits.length;
    const status: KpiStatus = incidentCount > 0 ? 'Breached' : 'Compliant';

    return buildResult({
      actualNumeric: incidentCount,
      actualDisplay:
        incidentCount > 0
          ? `${incidentCount} event${incidentCount === 1 ? '' : 's'} (${uniqueUnitCount} unit${uniqueUnitCount === 1 ? '' : 's'})`
          : '0 events',
      targetNumeric: 0,
      deviationDisplay:
        incidentCount > 0 ? `+${incidentCount} events · ${uniqueUnitCount} unique unit(s)` : '0 post-PM events',
      status,
      statusReason:
        incidentCount > 0
          ? `${incidentCount} breakdown(s) occurred 0–${windowDays}d post-PM across ${uniqueUnitCount} unique escalator unit(s).`
          : monthBreakdowns.length === 0
          ? 'No escalator breakdowns in selected month.'
          : `None of the ${monthBreakdowns.length} monthly breakdown(s) fell within 0–${windowDays} days after maintenance.`,
      dataAvailability: monthBreakdowns.length > 0 && withPmRefCount === 0 && approvedPms.length === 0 ? 'Partial' : 'Available',
      supportingTickets: postPmEvents,
      affectedUnits: uniqueUnits,
      uniqueAffectedUnitCount: uniqueUnitCount,
      applicableCount: incidentCount,
      excessCount: incidentCount,
      extraMetrics: {
        incidentCount,
        uniqueUnitCount
      }
    });
  }

  // =========================================================================
  // 5. OPERATIONAL AVAILABILITY (KINETIX LIFT): KNX-L03
  // =========================================================================
  if (rule.kpi_code === 'KNX-L03') {
    const targetPct = parseNumberOrNull(rule.target_value) ?? 99.0;
    const opHoursPerDay = parseNumberOrNull(scope.operating_hours_per_day) ?? 14;
    const verifiedHours = scope.operating_hours_verified === 1 && opHoursPerDay > 0;
    const breakdowns = monthTickets.filter(isApprovedBreakdown);
    const totalDowntimeHours = breakdowns.reduce((acc, t) => {
      const m = calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time);
      return acc + (m !== null ? m / 60 : 0);
    }, 0);

    if (!verifiedHours || rule.verification_status === 'unverified') {
      return buildResult({
        actualNumeric: null,
        actualDisplay: 'Unverified (Op. Hours)',
        targetNumeric: targetPct,
        deviationDisplay: `${totalDowntimeHours.toFixed(1)}h downtime logged`,
        status: 'Unverified',
        statusReason:
          'Contractual daily operating hours must be verified in Contract Config before finalizing operational availability and shortfall penalties.',
        dataAvailability: 'Partial',
        supportingTickets: breakdowns.map(t => toSupportingTicket(t)),
        extraMetrics: {
          totalDowntimeHours: Number(totalDowntimeHours.toFixed(2)),
          operatingHoursVerified: false
        }
      });
    }

    const unitsForCalc = activeUnitCount > 0 ? activeUnitCount : scope.contract_unit_count;
    const totalEligibleHours = unitsForCalc * daysInMonth(year, month) * opHoursPerDay;
    const availPct =
      totalEligibleHours > 0
        ? Math.max(0, Math.min(100, ((totalEligibleHours - totalDowntimeHours) / totalEligibleHours) * 100))
        : 100;
    const deficitPct = Math.max(0, targetPct - availPct);
    const status: KpiStatus = availPct < targetPct ? 'Breached' : availPct === targetPct ? 'At Limit' : 'Compliant';

    return buildResult({
      actualNumeric: Number(availPct.toFixed(2)),
      actualDisplay: `${availPct.toFixed(2)}%`,
      targetNumeric: targetPct,
      deviationDisplay:
        deficitPct > 0 ? `-${deficitPct.toFixed(2)}% shortfall` : `+${(availPct - targetPct).toFixed(2)}% above target`,
      status,
      statusReason: `${totalDowntimeHours.toFixed(2)}h breakdown downtime out of ${totalEligibleHours.toFixed(1)}h verified operating hours.`,
      dataAvailability: 'Available',
      supportingTickets: breakdowns.map(t => toSupportingTicket(t)),
      availabilityDeficitRatio: deficitPct / 100,
      eligibleOperatingHours: totalEligibleHours,
      extraMetrics: {
        totalDowntimeHours: Number(totalDowntimeHours.toFixed(2)),
        totalEligibleHours: Number(totalEligibleHours.toFixed(1)),
        operatingHoursPerDay: opHoursPerDay,
        operatingHoursVerified: true
      }
    });
  }

  // =========================================================================
  // 8. PM SCHEDULE COMPLIANCE: APX-01, VTX-01, KNX-L01, KNX-E01
  //    Automatically synced from pm_schedules ↔ Approved pm_reports
  //    (plus non-duplicate manual overrides from vendor_kpi_records)
  // =========================================================================
  if (
    rule.kpi_code === 'APX-01' ||
    rule.kpi_code === 'VTX-01' ||
    rule.kpi_code === 'KNX-L01' ||
    rule.kpi_code === 'KNX-E01'
  ) {
    const tolDays = rule.tolerance_days ?? 7;
    const isSymmetricWindow = rule.kpi_code === 'KNX-E01';
    const monthSchedules = pmSchedules.filter(s => s.period_year === year && s.period_month === month);
    const scheduledUnitNames = new Set(monthSchedules.map(s => (s.unit_name || '').trim().toUpperCase()).filter(Boolean));

    const approvedPmsAll = pmReports.filter(p => p.approval_status === 'Approved');
    const approvedPmsInMonth = approvedPmsAll.filter(
      p => p.pm_date >= monthStart && p.pm_date <= monthEnd
    );

    const manualExcludedRecs = kpiRecordsMonth.filter(
      r => r.is_excluded === 1 && (!r.unit_code || !scheduledUnitNames.has(r.unit_code.trim().toUpperCase()))
    );
    const manualEligibleRecs = kpiRecordsMonth.filter(
      r => r.is_excluded !== 1 && (!r.unit_code || !scheduledUnitNames.has(r.unit_code.trim().toUpperCase()))
    );

    const scheduleExcludedCount = monthSchedules.filter(s => Number(s.is_excluded) === 1).length;
    const eligibleSchedules = monthSchedules.filter(s => Number(s.is_excluded) !== 1);
    const totalExcludedCount = scheduleExcludedCount + manualExcludedRecs.length;

    if (eligibleSchedules.length === 0 && manualEligibleRecs.length === 0) {
      return buildResult({
        actualNumeric: null,
        actualDisplay: 'No Data',
        targetNumeric: parseNumberOrNull(rule.target_value),
        deviationDisplay:
          approvedPmsInMonth.length > 0
            ? `${approvedPmsInMonth.length} PM done · no planned schedule`
            : 'Planned schedule not set',
        status: 'No Data',
        statusReason:
          'Set monthly planned PM dates in Maintenance → PM Schedule (or Input KPI Data) to evaluate on-time compliance automatically.',
        excludedCount: totalExcludedCount,
        dataAvailability: approvedPmsInMonth.length > 0 ? 'Partial' : 'Missing',
        supplementalRecordCount: kpiRecordsMonth.length,
        extraMetrics: {
          completedPmReportsCount: approvedPmsInMonth.length,
          scheduledCount: 0,
          onTimeCount: 0,
          lateCount: 0,
          missedCount: 0,
          upcomingCount: 0,
          fromPmScheduleCount: 0,
          fromManualInputCount: 0
        }
      });
    }

    let onTime = 0;
    let late = 0;
    let missed = 0;
    let upcoming = 0;
    const lateUnits: string[] = [];
    const targetMonthPrefix = `${year}-${String(month).padStart(2, '0')}`;

    for (const s of eligibleSchedules) {
      let bestPm: PmDbRow | null = null;
      let bestAbsDelta = Infinity;
      for (const p of approvedPmsAll) {
        if (Number(p.unit_id) !== Number(s.unit_id)) continue;
        const delta = diffCalendarDays(s.planned_date, p.pm_date);
        if (delta === null) continue;
        const inSameMonth = String(p.pm_date).slice(0, 7) === targetMonthPrefix;
        if (inSameMonth || Math.abs(delta) <= 15) {
          if (Math.abs(delta) < bestAbsDelta) {
            bestAbsDelta = Math.abs(delta);
            bestPm = p;
          }
        }
      }

      if (bestPm) {
        const delta = diffCalendarDays(s.planned_date, bestPm.pm_date);
        const within = isSymmetricWindow
          ? delta !== null && Math.abs(delta) <= tolDays
          : delta !== null && delta <= tolDays;
        if (within) {
          onTime++;
        } else {
          late++;
          lateUnits.push(s.unit_name);
        }
      } else {
        const pastDays = diffCalendarDays(s.planned_date, todayIso);
        if (pastDays !== null && pastDays > tolDays) {
          late++;
          missed++;
          lateUnits.push(s.unit_name);
        } else {
          upcoming++;
        }
      }
    }

    for (const r of manualEligibleRecs) {
      if (r.status_override === 'Compliant') {
        onTime++;
        continue;
      }
      if (r.status_override === 'Breached') {
        late++;
        if (r.unit_code) lateUnits.push(r.unit_code);
        continue;
      }
      if (r.planned_date && r.actual_date) {
        const delta = diffCalendarDays(r.planned_date, r.actual_date);
        const within = isSymmetricWindow
          ? delta !== null && Math.abs(delta) <= tolDays
          : delta !== null && delta <= tolDays;
        if (within) onTime++;
        else {
          late++;
          if (r.unit_code) lateUnits.push(r.unit_code);
        }
      } else if (r.planned_date && !r.actual_date) {
        const pastDays = diffCalendarDays(r.planned_date, todayIso);
        if (pastDays !== null && pastDays > tolDays) {
          late++;
          missed++;
          if (r.unit_code) lateUnits.push(r.unit_code);
        } else {
          upcoming++;
        }
      } else {
        const pct = parseNumberOrNull(r.actual_value);
        if (pct !== null) {
          if (pct >= 100) onTime++;
          else late++;
        }
      }
    }

    const evaluatedCount = onTime + late;
    const totalScheduled = evaluatedCount + upcoming;

    if (evaluatedCount === 0 && upcoming > 0) {
      return buildResult({
        actualNumeric: null,
        actualDisplay: `0/${upcoming} done (Upcoming)`,
        targetNumeric: parseNumberOrNull(rule.target_value),
        deviationDisplay: `${upcoming} scheduled upcoming`,
        status: 'In Progress',
        statusReason: `${upcoming} unit(s) scheduled in PM Schedule — none have passed their ${isSymmetricWindow ? `±${tolDays}d` : `+${tolDays}d`} due window yet.`,
        excludedCount: totalExcludedCount,
        dataAvailability: 'Available',
        supplementalRecordCount: kpiRecordsMonth.length,
        extraMetrics: {
          scheduledCount: totalScheduled,
          onTimeCount: 0,
          lateCount: 0,
          missedCount: 0,
          upcomingCount: upcoming,
          completedPmReportsCount: approvedPmsInMonth.length,
          fromPmScheduleCount: eligibleSchedules.length,
          fromManualInputCount: manualEligibleRecs.length
        }
      });
    }

    const pct = evaluatedCount > 0 ? Number(((onTime / evaluatedCount) * 100).toFixed(1)) : 100;
    const status: KpiStatus = late > 0 ? 'Breached' : upcoming > 0 ? 'In Progress' : 'Compliant';
    return buildResult({
      actualNumeric: pct,
      actualDisplay:
        upcoming > 0
          ? `${pct}% (${onTime}/${evaluatedCount} due · ${upcoming} upcoming)`
          : `${pct}% (${onTime}/${evaluatedCount})`,
      targetNumeric: 100,
      deviationDisplay:
        late > 0
          ? `-${(100 - pct).toFixed(1)}% (${late} late/missed)`
          : upcoming > 0
          ? `On track (${upcoming} upcoming)`
          : 'On target',
      status,
      statusReason:
        late > 0
          ? `${late} PM visit(s) exceeded ${isSymmetricWindow ? `±${tolDays}d` : `+${tolDays}d`} tolerance (${missed} missed, ${late - missed} completed out of window).`
          : upcoming > 0
          ? `100% of ${evaluatedCount} completed/due PM visit(s) within ${isSymmetricWindow ? `±${tolDays}d` : `+${tolDays}d`}; ${upcoming} scheduled upcoming.`
          : `100% of ${evaluatedCount} eligible PM visits completed within ${isSymmetricWindow ? `±${tolDays}d` : `+${tolDays}d`} tolerance.`,
      excludedCount: totalExcludedCount,
      dataAvailability: 'Available',
      affectedUnits: Array.from(new Set(lateUnits)),
      supplementalRecordCount: kpiRecordsMonth.length,
      applicableCount: late,
      excessCount: late,
      extraMetrics: {
        scheduledCount: totalScheduled,
        onTimeCount: onTime,
        lateCount: late,
        missedCount: missed,
        upcomingCount: upcoming,
        completedPmReportsCount: approvedPmsInMonth.length,
        fromPmScheduleCount: eligibleSchedules.length,
        fromManualInputCount: manualEligibleRecs.length
      }
    });
  }

  // =========================================================================
  // 9. ON-SITE RESPONSE TIME: APX-02, VTX-02, KNX-E02
  // =========================================================================
  if (rule.kpi_code === 'APX-02' || rule.kpi_code === 'VTX-02' || rule.kpi_code === 'KNX-E02') {
    const excludedRecs = kpiRecordsMonth.filter(r => r.is_excluded === 1);
    const eligibleRecs = kpiRecordsMonth.filter(r => r.is_excluded !== 1);
    const limitMinutes = parseNumberOrNull(rule.target_value) ?? 30;

    if (eligibleRecs.length === 0) {
      return buildResult({
        actualNumeric: null,
        actualDisplay: 'No Data',
        targetNumeric: limitMinutes,
        deviationDisplay: 'Response time logs not recorded',
        status: 'No Data',
        statusReason: 'No monthly response time logs recorded yet for this period.',
        excludedCount: excludedRecs.length,
        dataAvailability: 'Missing',
        supplementalRecordCount: 0
      });
    }

    let workingBreaches = 0;
    let nonWorkingBreaches = 0;
    let maxMins = 0;
    const breachedUnits: string[] = [];

    for (const r of eligibleRecs) {
      const mins = parseNumberOrNull(r.actual_value);
      if (mins !== null && mins > maxMins) maxMins = mins;
      const seg = r.working_hours_segment || 'working';
      const segLimit = seg === 'non_working' ? limitMinutes * 2 : limitMinutes;
      const isBreach =
        r.status_override === 'Breached' ||
        (r.status_override !== 'Compliant' && mins !== null && mins > segLimit);
      if (isBreach) {
        if (seg === 'non_working') nonWorkingBreaches++;
        else workingBreaches++;
        if (r.unit_code) breachedUnits.push(r.unit_code);
      }
    }

    const totalBreaches = workingBreaches + nonWorkingBreaches;
    const status: KpiStatus = totalBreaches > 0 ? 'Breached' : 'Compliant';

    return buildResult({
      actualNumeric: maxMins,
      actualDisplay: totalBreaches > 0 ? `${maxMins} min (${totalBreaches} breach${totalBreaches === 1 ? '' : 'es'})` : `${maxMins} min max`,
      targetNumeric: limitMinutes,
      deviationDisplay: totalBreaches > 0 ? `${totalBreaches} dispatch(es) > ${limitMinutes} min` : `Within ≤ ${limitMinutes} min SLA`,
      status,
      statusReason: `${workingBreaches} operating-hour + ${nonWorkingBreaches} after-hour breach(es) out of ${eligibleRecs.length} logged callout(s).`,
      excludedCount: excludedRecs.length,
      dataAvailability: 'Available',
      affectedUnits: Array.from(new Set(breachedUnits)),
      supplementalRecordCount: kpiRecordsMonth.length,
      excessCount: totalBreaches,
      applicableCount: totalBreaches,
      extraMetrics: { workingBreaches, nonWorkingBreaches, totalLogged: eligibleRecs.length, maxMins }
    });
  }

  // =========================================================================
  // 10. ZERO-TOLERANCE SUPPLEMENTAL METRICS (generic fallback)
  // =========================================================================
  const eligibleRecs = kpiRecordsMonth.filter(r => r.is_excluded !== 1);
  if (eligibleRecs.length === 0) {
    return buildResult({
      actualNumeric: null,
      actualDisplay: 'No Data',
      targetNumeric: parseNumberOrNull(rule.target_value) ?? 0,
      deviationDisplay: 'No monthly log recorded',
      status: 'No Data',
      statusReason: `Log monthly ${rule.kpi_name} records via Input KPI Data to evaluate compliance.`,
      dataAvailability: 'Missing',
      supplementalRecordCount: 0
    });
  }

  let breachCount = 0;
  const unitsAffected: string[] = [];
  for (const r of eligibleRecs) {
    const val = parseNumberOrNull(r.actual_value);
    if (r.status_override === 'Breached') {
      breachCount += val !== null && val > 0 ? Math.round(val) : 1;
      if (r.unit_code) unitsAffected.push(r.unit_code);
    } else if (r.status_override === 'Compliant') {
      // 0 breaches
    } else if (val !== null && val > 0) {
      breachCount += Math.round(val);
      if (r.unit_code) unitsAffected.push(r.unit_code);
    }
  }

  const status: KpiStatus = breachCount > 0 ? 'Breached' : 'Compliant';
  return buildResult({
    actualNumeric: breachCount,
    actualDisplay: `${breachCount} ${rule.target_unit}`,
    targetNumeric: 0,
    deviationDisplay: breachCount > 0 ? `+${breachCount} noncompliance` : '0 noncompliance',
    status,
    statusReason:
      breachCount > 0
        ? `${breachCount} ${rule.target_unit} recorded against zero-tolerance target.`
        : `Zero ${rule.target_unit} confirmed in ${MONTH_NAMES[month - 1]} ${year}.`,
    dataAvailability: 'Available',
    affectedUnits: Array.from(new Set(unitsAffected)),
    supplementalRecordCount: eligibleRecs.length,
    applicableCount: breachCount,
    excessCount: breachCount
  });
}

function buildValidationWarnings(params: {
  scopes: ContractScopeRow[];
  rules: KpiRuleRow[];
  activeUnitCounts: Record<VendorScopeCode, number>;
}): Array<{
  id: number;
  severity: 'warning' | 'info' | 'resolved';
  scopeCode: VendorScopeCode;
  kpiCode: string | null;
  title: string;
  description: string;
  resolved: boolean;
}> {
  const { scopes, rules, activeUnitCounts } = params;
  const scopeByCode = new Map(scopes.map(s => [s.scope_code, s]));

  const knxEscScope = scopeByCode.get('kinetix-escalator');
  const knxEleScope = scopeByCode.get('kinetix-elevator');
  const apexScope = scopeByCode.get('apex-elevator');
  const vertexScope = scopeByCode.get('vertex-elevator');

  const knxEscActive = activeUnitCounts['kinetix-escalator'] || 0;
  const knxEscContract = knxEscScope?.contract_unit_count || 32;

  const allHaveRates = Boolean(
    parseNumberOrNull(apexScope?.monthly_unit_rate) &&
    parseNumberOrNull(vertexScope?.monthly_unit_rate) &&
    parseNumberOrNull(knxEleScope?.monthly_unit_rate) &&
    parseNumberOrNull(knxEscScope?.monthly_unit_rate)
  );
  const opHoursVerified = knxEleScope?.operating_hours_verified === 1;
  const unverifiedRulesCount = rules.filter(r => r.verification_status === 'unverified').length;

  return [
    {
      id: 1,
      severity: knxEscActive !== knxEscContract ? 'warning' : 'resolved',
      scopeCode: 'kinetix-escalator',
      kpiCode: 'KNX-E01',
      title: 'Escalator Fleet Count Alignment',
      description: `Asset Master shows ${knxEscActive} active escalators vs ${knxEscContract} units configured in Kinetix Esc SLA scope.`,
      resolved: knxEscActive === knxEscContract
    },
    {
      id: 2,
      severity: !opHoursVerified ? 'warning' : 'resolved',
      scopeCode: 'kinetix-elevator',
      kpiCode: 'KNX-L03',
      title: 'Operating Hours Baseline Verification',
      description: 'Daily 14-hour mall operating baseline is verified for Fleet Operational Availability calculations.',
      resolved: opHoursVerified
    },
    {
      id: 3,
      severity: unverifiedRulesCount > 0 ? 'warning' : 'resolved',
      scopeCode: 'apex-elevator',
      kpiCode: null,
      title: 'Demo SLA Rule Verification Status',
      description:
        unverifiedRulesCount > 0
          ? `${unverifiedRulesCount} KPI rule(s) pending verification in SLA Configuration.`
          : 'All 16 Grand Indonesia demo SLA rules are verified and active.',
      resolved: unverifiedRulesCount === 0
    },
    {
      id: 4,
      severity: !allHaveRates ? 'info' : 'resolved',
      scopeCode: 'kinetix-escalator',
      kpiCode: null,
      title: 'Demo SLA Unit Rates Configured',
      description: 'Monthly placeholder SLA rates are configured across all 4 scopes for automated credit estimation.',
      resolved: allHaveRates
    }
  ];
}

export type VendorKpiPeriodMode = 'monthly' | 'yearly';

export interface VendorKpiDashboardQuery {
  year?: number;
  month?: number;
  periodMode?: VendorKpiPeriodMode;
  vendor?: string;
  equipmentType?: string;
  scope?: string;
}

function aggregateRuleForYear(
  rule: KpiRuleRow,
  monthItems: EvaluatedKpiItem[],
  year: number
): EvaluatedKpiItem {
  const monthlyStatuses = monthItems.map((mi, idx) => ({
    month: idx + 1,
    label: MONTH_NAMES[idx],
    status: mi.status,
    actualDisplay: mi.actualDisplay
  }));

  const activeMonths = monthItems.filter(m => m.status !== 'Not Due');
  const latestActive = activeMonths[activeMonths.length - 1] || monthItems[monthItems.length - 1];

  // Yearly rules already reflect full-year cumulative state in the latest active month
  if (rule.evaluation_frequency === 'Yearly') {
    const breachedCount = latestActive.status === 'Breached' ? 1 : 0;
    return {
      ...latestActive,
      evaluationPeriodLabel: `Tahun ${year}`,
      monthlyStatuses,
      breachedMonthsCount: breachedCount,
      evaluatedMonthsCount: isEvaluatedStatus(latestActive.status) ? 1 : 0
    };
  }

  // Semiannual / Quarterly rules: deduplicate by evaluationPeriodKey across active months
  if (rule.evaluation_frequency === 'Semiannual' || rule.evaluation_frequency === 'Quarterly') {
    const periodMap = new Map<string, EvaluatedKpiItem>();
    for (const mi of activeMonths) {
      periodMap.set(mi.evaluationPeriodKey, mi);
    }
    const periods = Array.from(periodMap.values());
    const breached = periods.filter(p => p.status === 'Breached');
    const atLimit = periods.filter(p => p.status === 'At Limit');
    const evaluated = periods.filter(p => isEvaluatedStatus(p.status));
    const compliant = evaluated.filter(p => isCompliantStatus(p.status));
    const inProgress = periods.filter(p => p.status === 'In Progress');
    const unverified = periods.filter(p => p.status === 'Unverified');

    let status: KpiStatus;
    if (breached.length > 0) status = 'Breached';
    else if (atLimit.length > 0) status = 'At Limit';
    else if (evaluated.length > 0) status = 'Compliant';
    else if (inProgress.length > 0) status = 'In Progress';
    else if (unverified.length > 0) status = 'Unverified';
    else status = latestActive.status;

    const actualDisplay =
      evaluated.length > 0
        ? breached.length > 0
          ? `${breached.length}/${periods.length} periode breach`
          : `${compliant.length}/${evaluated.length} periode patuh`
        : latestActive.actualDisplay;

    return {
      ...latestActive,
      evaluationPeriodLabel: `Tahun ${year}`,
      actualDisplay,
      deviationDisplay:
        breached.length > 0
          ? `${breached.length} periode lewat batas`
          : evaluated.length > 0
          ? 'Sesuai target'
          : latestActive.deviationDisplay,
      status,
      statusReason: `${compliant.length} patuh, ${breached.length} breach dari ${periods.length} periode evaluasi di ${year}.`,
      monthlyStatuses,
      breachedMonthsCount: breached.length,
      evaluatedMonthsCount: evaluated.length
    };
  }

  // Monthly (and Unverified monthly) rules: aggregate across all active elapsed months
  const breachedMonths = activeMonths.filter(m => m.status === 'Breached');
  const atLimitMonths = activeMonths.filter(m => m.status === 'At Limit');
  const evaluatedMonths = activeMonths.filter(m => isEvaluatedStatus(m.status));
  const compliantMonths = evaluatedMonths.filter(m => isCompliantStatus(m.status));
  const inProgressMonths = activeMonths.filter(m => m.status === 'In Progress');
  const unverifiedMonths = activeMonths.filter(m => m.status === 'Unverified');

  // Merge supporting tickets (deduplicated by ticket id, newest first)
  const ticketMap = new Map<number, SupportingTicketItem>();
  const affectedUnitsSet = new Set<string>();
  let totalExcluded = 0;
  let totalSupplemental = 0;
  for (const mi of activeMonths) {
    for (const tk of mi.supportingTickets) {
      if (!ticketMap.has(tk.id)) ticketMap.set(tk.id, tk);
    }
    for (const u of mi.affectedUnits) affectedUnitsSet.add(u);
    totalExcluded += mi.excludedCount;
    totalSupplemental += mi.supplementalRecordCount;
  }
  const mergedTickets = Array.from(ticketMap.values()).sort((a, b) =>
    `${b.problemDate} ${b.problemTime}`.localeCompare(`${a.problemDate} ${a.problemTime}`)
  );
  const mergedUnits = Array.from(affectedUnitsSet);

  // Aggregate status
  let status: KpiStatus;
  if (breachedMonths.length > 0) status = 'Breached';
  else if (atLimitMonths.length > 0) status = 'At Limit';
  else if (evaluatedMonths.length > 0) status = 'Compliant';
  else if (inProgressMonths.length > 0) status = 'In Progress';
  else if (unverifiedMonths.length > 0) status = 'Unverified';
  else status = activeMonths.length === 0 ? 'Not Due' : 'No Data';

  // Aggregate numeric & human-readable display per KPI type
  let actualNumeric: number | null = latestActive.actualNumeric;
  let actualDisplay = latestActive.actualDisplay;
  let deviationDisplay =
    breachedMonths.length > 0
      ? `${breachedMonths.length} bln breach`
      : evaluatedMonths.length > 0
      ? `${compliantMonths.length}/${evaluatedMonths.length} bln patuh`
      : latestActive.deviationDisplay;

  const code = rule.kpi_code;
  if (code === 'APX-03' || code === 'VTX-03' || code === 'KNX-E03') {
    const sum = activeMonths.reduce((acc, m) => acc + (m.actualNumeric ?? 0), 0);
    actualNumeric = sum;
    actualDisplay =
      breachedMonths.length > 0
        ? `${sum} total (${breachedMonths.length} bln breach)`
        : `${sum} total`;
  } else if (
    code === 'APX-04' ||
    code === 'VTX-04' ||
    code === 'KNX-L02' ||
    code === 'KNX-L04' ||
    code === 'KNX-E04'
  ) {
    const sum = activeMonths.reduce((acc, m) => acc + (m.actualNumeric ?? 0), 0);
    actualNumeric = sum;
    actualDisplay =
      breachedMonths.length > 0
        ? `${sum} kejadian (${breachedMonths.length} bln breach)`
        : `${sum} kejadian`;
  } else if (code === 'APX-01' || code === 'VTX-01' || code === 'KNX-L01' || code === 'KNX-E01') {
    const onTimeSum = activeMonths.reduce((acc, m) => acc + (m.extraMetrics?.onTimeCount ?? 0), 0);
    const lateSum = activeMonths.reduce((acc, m) => acc + (m.extraMetrics?.lateCount ?? 0), 0);
    const upcomingSum = activeMonths.reduce((acc, m) => acc + (m.extraMetrics?.upcomingCount ?? 0), 0);
    const done = onTimeSum + lateSum;
    if (done === 0) {
      actualNumeric = null;
      actualDisplay = upcomingSum > 0 ? `0/${upcomingSum} terjadwal` : 'Belum Ada Data';
    } else {
      const pct = Number(((onTimeSum / done) * 100).toFixed(1));
      actualNumeric = pct;
      actualDisplay = `${pct}% (${onTimeSum}/${done})`;
    }
  } else if (code === 'APX-02' || code === 'VTX-02' || code === 'KNX-E02') {
    if (evaluatedMonths.length === 0) {
      actualNumeric = null;
      actualDisplay = 'Belum Ada Data';
    } else {
      const sum = evaluatedMonths.reduce((acc, m) => acc + (m.actualNumeric ?? 0), 0);
      actualNumeric = sum;
      actualDisplay = `${sum} breach (${evaluatedMonths.length} bln)`;
    }
  } else if (code === 'KNX-L03') {
    const totalDt = activeMonths.reduce((acc, m) => acc + (m.extraMetrics?.totalDowntimeHours ?? 0), 0);
    if (status === 'Unverified') {
      actualNumeric = null;
      actualDisplay = `${totalDt.toFixed(1)}j downtime (Unverified)`;
    } else if (evaluatedMonths.length > 0) {
      const avg =
        evaluatedMonths.reduce((acc, m) => acc + (m.actualNumeric ?? 100), 0) / evaluatedMonths.length;
      actualNumeric = Number(avg.toFixed(2));
      actualDisplay = `${avg.toFixed(2)}% rata-rata`;
    }
  } else {
    if (evaluatedMonths.length > 0) {
      actualDisplay = `${compliantMonths.length}/${evaluatedMonths.length} bln patuh`;
    } else if (status === 'No Data') {
      actualDisplay = 'Belum Ada Data';
    }
  }

  // Aggregate penalty summary for this KPI across the year
  let annualPenaltyAmount = 0;
  let hasPendingPenalty = false;
  let anyPenaltyApplicable = false;
  for (const mi of activeMonths) {
    if (mi.status === 'Breached' || mi.penalty.applicable) {
      anyPenaltyApplicable = true;
      if (mi.penalty.status === 'pending_calculation') hasPendingPenalty = true;
      else if (mi.penalty.status === 'applied') annualPenaltyAmount += mi.penalty.appliedAmount ?? 0;
      else if (mi.penalty.status === 'verified') annualPenaltyAmount += mi.penalty.verifiedAmount ?? 0;
      else if (mi.penalty.status === 'estimated') annualPenaltyAmount += mi.penalty.estimatedAmount ?? 0;
    }
  }

  const aggregatedPenalty: PenaltyCalculationResult = anyPenaltyApplicable
    ? {
        ...latestActive.penalty,
        applicable: true,
        evaluationPeriodKey: `${year}`,
        status:
          annualPenaltyAmount > 0
            ? 'estimated'
            : hasPendingPenalty
            ? 'pending_calculation'
            : latestActive.penalty.status,
        estimatedAmount: annualPenaltyAmount > 0 ? annualPenaltyAmount : null,
        verifiedAmount: null,
        appliedAmount: null,
        basisSummary: `${breachedMonths.length} bulan breach di ${year}`
      }
    : {
        ...latestActive.penalty,
        applicable: false,
        evaluationPeriodKey: `${year}`,
        status: 'none',
        estimatedAmount: 0,
        basisSummary: `Tidak ada breach di ${year}`
      };

  const statusReason =
    breachedMonths.length > 0
      ? `${breachedMonths.length} bulan melewati batas di ${year} (${breachedMonths
          .map(b => b.evaluationPeriodLabel)
          .slice(0, 4)
          .join(', ')}).`
      : evaluatedMonths.length > 0
      ? `Patuh pada ${compliantMonths.length} dari ${evaluatedMonths.length} bulan terevaluasi di ${year}.`
      : latestActive.statusReason;

  return {
    ...latestActive,
    evaluationPeriodLabel: `Tahun ${year}`,
    evaluationPeriodKey: `${year}`,
    actualNumeric,
    actualDisplay,
    deviationDisplay,
    status,
    statusReason,
    excludedCount: totalExcluded,
    affectedUnits: mergedUnits,
    uniqueAffectedUnitCount: mergedUnits.length,
    supportingTickets: mergedTickets,
    supplementalRecordCount: totalSupplemental,
    penalty: aggregatedPenalty,
    monthlyStatuses,
    breachedMonthsCount: breachedMonths.length,
    evaluatedMonthsCount: evaluatedMonths.length
  };
}

export async function buildVendorKpiDashboard(query: VendorKpiDashboardQuery) {
  await ensureVendorKpiMasterSeeded();

  const periodMode: VendorKpiPeriodMode = query.periodMode === 'yearly' ? 'yearly' : 'monthly';
  const today = getWibTodayParts();

  // Determine available years & default reporting period from latest ticket data
  // Prefer latest Approved + Coordinator-categorized Breakdown ticket so KPI doesn't default to a 0-breakdown month when breakdowns exist
  const [latestBreakdownRow, latestTicketRow, ticketYearsRows] = await Promise.all([
    queryOne<{ latest_date: string | null }>(
      `SELECT MAX(SUBSTR(TRIM(problem_date), 1, 10)) as latest_date
       FROM tickets
       WHERE approval_status = 'Approved'
         AND LOWER(TRIM(COALESCE(coordinator_category, ''))) = 'breakdown';`
    ),
    queryOne<{ latest_date: string | null }>(
      "SELECT MAX(SUBSTR(TRIM(problem_date), 1, 10)) as latest_date FROM tickets WHERE approval_status = 'Approved';"
    ),
    queryAll<{ yr: string }>(
      `SELECT DISTINCT SUBSTR(TRIM(problem_date), 1, 4) as yr FROM tickets WHERE LENGTH(TRIM(problem_date)) >= 4
       UNION
       SELECT DISTINCT CAST(period_year AS TEXT) as yr FROM vendor_kpi_records
       ORDER BY yr DESC;`
    )
  ]);

  let defaultYear = today.year;
  let defaultMonth = today.month;
  const preferredDate = normalizeIsoDate(latestBreakdownRow?.latest_date) || normalizeIsoDate(latestTicketRow?.latest_date);
  if (preferredDate && /^\d{4}-\d{2}/.test(preferredDate)) {
    defaultYear = Number(preferredDate.slice(0, 4));
    defaultMonth = Number(preferredDate.slice(5, 7));
  }

  const selectedYear =
    query.year && Number.isInteger(query.year) && query.year >= 2020 && query.year <= 2035
      ? query.year
      : defaultYear;
  const selectedMonth =
    query.month && Number.isInteger(query.month) && query.month >= 1 && query.month <= 12
      ? query.month
      : defaultMonth;

  const availableYears = Array.from(
    new Set([
      ...ticketYearsRows.map(r => Number(r.yr)).filter(n => Number.isFinite(n) && n >= 2020),
      today.year,
      selectedYear
    ])
  ).sort((a, b) => b - a);

  // Fetch master & operational datasets in two bounded parallel batches
  // (avoids saturating the 10-connection pg.Pool on cold starts / concurrent traffic)
  const [scopes, rules, units, rawTickets, pmReports] = await Promise.all([
    queryAll<ContractScopeRow>('SELECT * FROM vendor_contract_scopes ORDER BY id ASC;'),
    queryAll<KpiRuleRow>('SELECT * FROM vendor_kpi_rules ORDER BY scope_code ASC, sort_order ASC, id ASC;'),
    queryAll<UnitDbRow>(
      `SELECT u.id, u.name, u.unit_type, v.name as vendor_name, u.is_active
       FROM units u
       JOIN vendors v ON u.vendor_id = v.id
       WHERE u.is_active = 1
       ORDER BY u.name ASC;`
    ),
    queryAll<TicketDbRow>(
      `SELECT t.id, t.ticket_number, t.problem_date, t.problem_time, t.close_date, t.close_time,
              COALESCE(NULLIF(TRIM(t.unit_type), ''), u.unit_type) as unit_type,
              COALESCE(v.name, '') as vendor_name,
              t.unit_id,
              COALESCE(u.name, '') as unit_name,
              t.coordinator_category, t.approval_status, t.status,
              t.is_entrapment, t.entrapment_duration, t.last_pm_date, t.problem_detail_text
       FROM tickets t
       LEFT JOIN vendors v ON t.vendor_id = v.id
       LEFT JOIN units u ON t.unit_id = u.id
       WHERE SUBSTR(TRIM(t.problem_date), 1, 10) >= ? AND SUBSTR(TRIM(t.problem_date), 1, 10) <= ?
       ORDER BY t.problem_date DESC, t.problem_time DESC;`,
      [`${selectedYear - 1}-12-01`, `${selectedYear}-12-31`]
    ),
    queryAll<PmDbRow>(
      `SELECT p.id, p.report_number, p.pm_date,
              COALESCE(NULLIF(TRIM(p.unit_type), ''), u.unit_type) as unit_type,
              COALESCE(v.name, '') as vendor_name,
              p.unit_id,
              COALESCE(u.name, '') as unit_name,
              p.approval_status
       FROM pm_reports p
       LEFT JOIN vendors v ON p.vendor_id = v.id
       LEFT JOIN units u ON p.unit_id = u.id
       WHERE SUBSTR(TRIM(p.pm_date), 1, 10) >= ? AND SUBSTR(TRIM(p.pm_date), 1, 10) <= ?
       ORDER BY p.pm_date DESC;`,
      [`${selectedYear - 1}-12-01`, `${selectedYear + 1}-01-15`]
    )
  ]);

  const tickets: TicketDbRow[] = rawTickets.map(t => ({
    ...t,
    problem_date: normalizeIsoDate(t.problem_date),
    close_date: t.close_date ? normalizeIsoDate(t.close_date) : null,
    last_pm_date: t.last_pm_date ? normalizeIsoDate(t.last_pm_date) : null
  }));

  const [pmSchedules, partReplacements, kpiRecords, penaltyRecords, correctiveActions] = await Promise.all([
    queryAll<PmScheduleDbRow>(
      `SELECT ps.id, ps.unit_id, u.name as unit_name, v.name as vendor_name,
              ps.unit_type, ps.period_year, ps.period_month, ps.planned_date,
              ps.pm_type, ps.is_excluded, ps.exclusion_reason, ps.notes
       FROM pm_schedules ps
       JOIN units u ON ps.unit_id = u.id
       JOIN vendors v ON ps.vendor_id = v.id
       WHERE ps.period_year = ?
       ORDER BY ps.period_month ASC, ps.planned_date ASC;`,
      [selectedYear]
    ).catch((err: any) => {
      if (err?.code === '42P01' || /pm_schedules/i.test(String(err?.message || ''))) {
        console.warn('pm_schedules table unavailable, continuing Vendor KPI evaluation without schedules:', err?.message);
        return [] as PmScheduleDbRow[];
      }
      throw err;
    }),
    queryAll<PartDbRow>(
      `SELECT pr.id, pr.report_number, pr.replacement_date, pr.unit_type, v.name as vendor_name,
              pr.unit_id, u.name as unit_name, pr.approval_status
       FROM part_replacements pr
       JOIN vendors v ON pr.vendor_id = v.id
       JOIN units u ON pr.unit_id = u.id
       WHERE pr.replacement_date >= ? AND pr.replacement_date <= ?
       ORDER BY pr.replacement_date DESC;`,
      [`${selectedYear}-01-01`, `${selectedYear}-12-31`]
    ),
    queryAll<KpiRecordRow>(
      'SELECT * FROM vendor_kpi_records WHERE period_year = ? ORDER BY period_month ASC, id ASC;',
      [selectedYear]
    ),
    queryAll<PenaltyRecordRow>('SELECT * FROM vendor_penalty_records ORDER BY id DESC;'),
    queryAll<CorrectiveActionRow>(
      'SELECT * FROM vendor_corrective_actions ORDER BY CASE status WHEN \'Overdue\' THEN 1 WHEN \'Open\' THEN 2 WHEN \'In Progress\' THEN 3 ELSE 4 END, due_date ASC, id DESC;'
    )
  ]);

  const savedPenaltyMap = new Map<string, PenaltyRecordRow>();
  for (const p of penaltyRecords) {
    const key = `${p.scope_code}::${p.kpi_code}::${p.evaluation_period_key}`;
    if (!savedPenaltyMap.has(key)) savedPenaltyMap.set(key, p);
  }

  // Group units, tickets, pm, parts, records by scope
  const activeUnitCounts: Record<VendorScopeCode, number> = {
    'apex-elevator': 0,
    'vertex-elevator': 0,
    'kinetix-elevator': 0,
    'kinetix-escalator': 0
  };
  const unitsByScope: Record<VendorScopeCode, string[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const u of units) {
    const sc = normalizeScopeFromVendorAndType(u.vendor_name, u.unit_type);
    if (sc) {
      activeUnitCounts[sc]++;
      unitsByScope[sc].push(u.name);
    }
  }

  const ticketsByScope: Record<VendorScopeCode, TicketDbRow[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const t of tickets) {
    const sc = normalizeScopeFromVendorAndType(t.vendor_name, t.unit_type);
    if (sc) ticketsByScope[sc].push(t);
  }

  const pmByScope: Record<VendorScopeCode, PmDbRow[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const p of pmReports) {
    const sc = normalizeScopeFromVendorAndType(p.vendor_name, p.unit_type);
    if (sc) pmByScope[sc].push(p);
  }

  const pmSchedulesByScope: Record<VendorScopeCode, PmScheduleDbRow[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const ps of pmSchedules) {
    const sc = normalizeScopeFromVendorAndType(ps.vendor_name, ps.unit_type);
    if (sc) pmSchedulesByScope[sc].push(ps);
  }

  const partsByScope: Record<VendorScopeCode, PartDbRow[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const pr of partReplacements) {
    const sc = normalizeScopeFromVendorAndType(pr.vendor_name, pr.unit_type);
    if (sc) partsByScope[sc].push(pr);
  }

  const recordsByScope: Record<VendorScopeCode, KpiRecordRow[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };
  for (const rec of kpiRecords) {
    if (recordsByScope[rec.scope_code]) {
      recordsByScope[rec.scope_code].push(rec);
    }
  }

  // Filter scopes according to global filters (vendor, equipmentType, scope)
  const matchesGlobalScopeFilter = (s: ContractScopeRow): boolean => {
    if (query.scope && query.scope !== 'all' && s.scope_code !== query.scope) return false;
    if (query.vendor && query.vendor !== 'all') {
      const vq = query.vendor.toLowerCase();
      if (vq === 'apex' && s.vendor_key !== 'APEX') return false;
      if (vq === 'vertex' && s.vendor_key !== 'VERTEX') return false;
      if (vq === 'kinetix' && s.vendor_key !== 'KINETIX') return false;
    }
    if (query.equipmentType && query.equipmentType !== 'all') {
      const eq = query.equipmentType.toLowerCase();
      const isEsc = s.equipment_type === 'Eskalator';
      if ((eq === 'escalator' || eq === 'eskalator') && !isEsc) return false;
      if (eq === 'elevator' && isEsc) return false;
    }
    return true;
  };

  const scopeMap = new Map(scopes.map(s => [s.scope_code, s]));

  // Precompute 12-month evaluation matrix once per scope & rule (used for monthly view, yearly rollup, calendar, and charts)
  const monthlyMatrixByScope: Record<VendorScopeCode, Map<string, EvaluatedKpiItem[]>> = {
    'apex-elevator': new Map(),
    'vertex-elevator': new Map(),
    'kinetix-elevator': new Map(),
    'kinetix-escalator': new Map()
  };

  const annualCalendars: Record<
    VendorScopeCode,
    Array<{
      kpiCode: string;
      kpiName: string;
      kpiCategory: NormalizedKpiCategory;
      evaluationFrequency: string;
      months: Array<{
        month: number;
        monthLabel: string;
        status: KpiStatus;
        actualDisplay: string;
        targetDisplay: string;
        statusReason: string;
        evaluationPeriodLabel: string;
      }>;
    }>
  > = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };

  const evaluatedByScope: Record<VendorScopeCode, EvaluatedKpiItem[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };

  const monthlySelectedByScope: Record<VendorScopeCode, EvaluatedKpiItem[]> = {
    'apex-elevator': [],
    'vertex-elevator': [],
    'kinetix-elevator': [],
    'kinetix-escalator': []
  };

  for (const s of scopes) {
    const scopeRules = rules.filter(r => r.scope_code === s.scope_code);
    const scopeTickets = ticketsByScope[s.scope_code];
    const scopePms = pmByScope[s.scope_code];
    const scopeParts = partsByScope[s.scope_code];
    const scopeRecs = recordsByScope[s.scope_code];
    const unitCount = activeUnitCounts[s.scope_code];

    for (const r of scopeRules) {
      const monthItems: EvaluatedKpiItem[] = [];
      for (let m = 1; m <= 12; m++) {
        const isFutureMonth = selectedYear > today.year || (selectedYear === today.year && m > today.month);
        if (isFutureMonth) {
          const { key, label } = formatEvaluationPeriodKey(r.evaluation_frequency, selectedYear, m);
          monthItems.push({
            kpiCode: r.kpi_code,
            scopeCode: s.scope_code,
            vendorName: s.vendor_name,
            equipmentType: s.equipment_type,
            kpiName: r.kpi_name,
            kpiCategory: r.kpi_category,
            evaluationFrequency: r.evaluation_frequency,
            penaltyEvaluationFrequency: r.penalty_evaluation_frequency,
            evaluationPeriodLabel: label,
            evaluationPeriodKey: key,
            actualNumeric: null,
            actualDisplay: 'Not Due',
            targetNumeric: parseNumberOrNull(r.target_value),
            targetDisplay: r.target_display,
            targetUnit: r.target_unit,
            deviationDisplay: 'Upcoming period',
            status: 'Not Due',
            statusReason: 'Future reporting month.',
            verificationStatus: r.verification_status,
            verificationNote: r.verification_note,
            contractualDescription: r.contractual_description,
            methodology: r.methodology,
            calculationMethod: r.calculation_method,
            toleranceText: r.tolerance_text,
            contractualExclusions: r.contractual_exclusions,
            excludedCount: 0,
            dataSource: r.data_source,
            dataAvailability: 'Missing',
            contractReference: r.contract_reference,
            affectedUnits: [],
            uniqueAffectedUnitCount: 0,
            supportingTickets: [],
            supplementalRecordCount: 0,
            penalty: {
              applicable: false,
              status: 'none',
              evaluationPeriodKey: key,
              formulaText: r.penalty_formula_text,
              estimatedAmount: 0,
              verifiedAmount: null,
              appliedAmount: null,
              pendingReason: null,
              basisSummary: 'Upcoming period',
              notes: null,
              verifiedBy: null,
              verifiedAt: null,
              appliedBy: null,
              appliedAt: null
            }
          });
          continue;
        }
        monthItems.push(
          evaluateSingleRuleForMonth(r, {
            scope: s,
            activeUnitCount: unitCount,
            unitNames: unitsByScope[s.scope_code],
            tickets: scopeTickets,
            pmReports: scopePms,
            pmSchedules: pmSchedulesByScope[s.scope_code],
            partReplacements: scopeParts,
            records: scopeRecs,
            savedPenaltyMap,
            year: selectedYear,
            month: m,
            todayIso: today.iso
          })
        );
      }

      monthlyMatrixByScope[s.scope_code].set(r.kpi_code, monthItems);

      annualCalendars[s.scope_code].push({
        kpiCode: r.kpi_code,
        kpiName: r.kpi_name,
        kpiCategory: r.kpi_category,
        evaluationFrequency: r.evaluation_frequency,
        months: monthItems.map((mi, idx) => ({
          month: idx + 1,
          monthLabel: MONTH_NAMES[idx],
          status: mi.status,
          actualDisplay: mi.actualDisplay,
          targetDisplay: mi.targetDisplay,
          statusReason: mi.statusReason,
          evaluationPeriodLabel: mi.evaluationPeriodLabel
        }))
      });

      // Selected month item (evaluate explicitly even if user picked a future month so monthly inspection stays consistent)
      const selectedMonthIsFuture =
        selectedYear > today.year || (selectedYear === today.year && selectedMonth > today.month);
      const selectedMonthItem = selectedMonthIsFuture
        ? evaluateSingleRuleForMonth(r, {
            scope: s,
            activeUnitCount: unitCount,
            unitNames: unitsByScope[s.scope_code],
            tickets: scopeTickets,
            pmReports: scopePms,
            pmSchedules: pmSchedulesByScope[s.scope_code],
            partReplacements: scopeParts,
            records: scopeRecs,
            savedPenaltyMap,
            year: selectedYear,
            month: selectedMonth,
            todayIso: today.iso
          })
        : monthItems[selectedMonth - 1];

      monthlySelectedByScope[s.scope_code].push(selectedMonthItem);

      if (periodMode === 'yearly') {
        evaluatedByScope[s.scope_code].push(aggregateRuleForYear(r, monthItems, selectedYear));
      } else {
        evaluatedByScope[s.scope_code].push({
          ...selectedMonthItem,
          monthlyStatuses: monthItems.map((mi, idx) => ({
            month: idx + 1,
            label: MONTH_NAMES[idx],
            status: mi.status,
            actualDisplay: mi.actualDisplay
          }))
        });
      }
    }
  }

  const filteredScopes = scopes.filter(matchesGlobalScopeFilter);
  const filteredScopeCodes = new Set(filteredScopes.map(s => s.scope_code));
  const allFilteredKpis = filteredScopes.flatMap(s => evaluatedByScope[s.scope_code]);

  // =========================================================================
  // SECTION A — EXECUTIVE SUMMARY
  // =========================================================================
  const evaluatedKpis = allFilteredKpis.filter(k => isEvaluatedStatus(k.status));
  const compliantKpis = evaluatedKpis.filter(k => isCompliantStatus(k.status));
  const breachedKpis = allFilteredKpis.filter(k => k.status === 'Breached');
  const atLimitKpis = allFilteredKpis.filter(k => k.status === 'At Limit');
  const unverifiedOrNoDataKpis = allFilteredKpis.filter(
    k => k.status === 'Unverified' || k.status === 'No Data'
  );

  // Deduplicate penalty exposure by (scope_code, kpi_code, evaluation_period_key)
  // In yearly mode, collect across all active months of selectedYear so every breached monthly period is captured without double-counting annual caps
  const penaltySourceKpis: EvaluatedKpiItem[] =
    periodMode === 'yearly'
      ? filteredScopes.flatMap(s => {
          const items: EvaluatedKpiItem[] = [];
          for (const monthItems of monthlyMatrixByScope[s.scope_code].values()) {
            for (const mi of monthItems) {
              if (mi.status !== 'Not Due') items.push(mi);
            }
          }
          return items;
        })
      : allFilteredKpis;

  const penaltyItemsAll: Array<{
    scopeCode: VendorScopeCode;
    vendorName: string;
    equipmentType: string;
    kpiCode: string;
    kpiName: string;
    evaluationFrequency: string;
    penaltyEvaluationFrequency: string;
    evaluationPeriodKey: string;
    evaluationPeriodLabel: string;
    status: PenaltyCalculationResult['status'];
    formulaText: string;
    basisSummary: string;
    estimatedAmount: number | null;
    verifiedAmount: number | null;
    appliedAmount: number | null;
    pendingReason: string | null;
    notes: string | null;
    verifiedBy: string | null;
    verifiedAt: string | null;
    appliedBy: string | null;
    appliedAt: string | null;
  }> = [];
  const seenPenaltyKeys = new Set<string>();

  for (const k of penaltySourceKpis) {
    if (k.status === 'Breached' || k.penalty.applicable) {
      const dedupKey = `${k.scopeCode}::${k.kpiCode}::${k.penalty.evaluationPeriodKey}`;
      if (seenPenaltyKeys.has(dedupKey)) continue;
      seenPenaltyKeys.add(dedupKey);
      penaltyItemsAll.push({
        scopeCode: k.scopeCode,
        vendorName: k.vendorName,
        equipmentType: k.equipmentType,
        kpiCode: k.kpiCode,
        kpiName: k.kpiName,
        evaluationFrequency: k.evaluationFrequency,
        penaltyEvaluationFrequency: k.penaltyEvaluationFrequency,
        evaluationPeriodKey: k.penalty.evaluationPeriodKey,
        evaluationPeriodLabel: k.evaluationPeriodLabel,
        status: k.penalty.status,
        formulaText: k.penalty.formulaText,
        basisSummary: k.penalty.basisSummary,
        estimatedAmount: k.penalty.estimatedAmount,
        verifiedAmount: k.penalty.verifiedAmount,
        appliedAmount: k.penalty.appliedAmount,
        pendingReason: k.penalty.pendingReason,
        notes: k.penalty.notes,
        verifiedBy: k.penalty.verifiedBy,
        verifiedAt: k.penalty.verifiedAt,
        appliedBy: k.penalty.appliedBy,
        appliedAt: k.penalty.appliedAt
      });
    }
  }

  let estimatedPenaltyExposure = 0;
  let verifiedPenaltyTotal = 0;
  let appliedPenaltyTotal = 0;
  let pendingCalculationCount = 0;
  for (const p of penaltyItemsAll) {
    if (p.status === 'pending_calculation') {
      pendingCalculationCount++;
    } else if (p.status === 'estimated') {
      estimatedPenaltyExposure += p.estimatedAmount || 0;
    } else if (p.status === 'verified') {
      verifiedPenaltyTotal += p.verifiedAmount ?? p.estimatedAmount ?? 0;
    } else if (p.status === 'applied') {
      appliedPenaltyTotal += p.appliedAmount ?? p.verifiedAmount ?? p.estimatedAmount ?? 0;
    }
  }

  // Safety & Critical Breaches: evacuation, repeated breakdown, post-PM breakdown
  const criticalSafetyCodes = new Set(['APX-04', 'VTX-04', 'KNX-L02', 'KNX-L04', 'KNX-E04']);
  const safetyCriticalBreaches = breachedKpis.filter(k => criticalSafetyCodes.has(k.kpiCode)).length;

  // Corrective actions filtered by active scopes + overdue status refresh
  const filteredActions = correctiveActions
    .filter(a => filteredScopeCodes.has(a.scope_code))
    .map(a => {
      const effectiveStatus =
        a.status !== 'Closed' && a.due_date < today.iso ? 'Overdue' : a.status;
      return { ...a, status: effectiveStatus };
    });
  const openCorrectiveActionsCount = filteredActions.filter(a => a.status !== 'Closed').length;

  const overallComplianceRate =
    evaluatedKpis.length > 0
      ? Number(((compliantKpis.length / evaluatedKpis.length) * 100).toFixed(1))
      : null;

  // =========================================================================
  // SECTION B — VENDOR CONTRACT SCOPE OVERVIEW CARDS (Always 4 scopes)
  // =========================================================================
  const { start: selMonthStart, end: selMonthEnd } = getMonthRange(selectedYear, selectedMonth);
  const yearStartIso = `${selectedYear}-01-01`;
  const yearEndIso = `${selectedYear}-12-31`;

  const monthsWithBreakdownsMap = new Map<number, { count: number; escalatorCount: number; elevatorCount: number }>();
  for (const t of tickets) {
    if (!isApprovedBreakdown(t)) continue;
    if (t.problem_date < yearStartIso || t.problem_date > yearEndIso) continue;
    const m = Number(t.problem_date.slice(5, 7));
    if (!Number.isInteger(m) || m < 1 || m > 12) continue;
    const cur = monthsWithBreakdownsMap.get(m) || { count: 0, escalatorCount: 0, elevatorCount: 0 };
    cur.count++;
    const isEsc = (t.unit_type || '').toLowerCase().includes('esk') || (t.unit_type || '').toLowerCase().includes('esc');
    if (isEsc) cur.escalatorCount++;
    else cur.elevatorCount++;
    monthsWithBreakdownsMap.set(m, cur);
  }
  const monthsWithBreakdowns = Array.from(monthsWithBreakdownsMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([m, stats]) => ({
      month: m,
      label: MONTH_NAMES[m - 1],
      ...stats
    }));

  const vendorScopeCards = scopes.map(s => {
    const items = evaluatedByScope[s.scope_code];
    const scopeAllTickets = ticketsByScope[s.scope_code] || [];
    const periodTickets =
      periodMode === 'yearly'
        ? scopeAllTickets.filter(t => t.problem_date >= yearStartIso && t.problem_date <= yearEndIso)
        : scopeAllTickets.filter(t => t.problem_date >= selMonthStart && t.problem_date <= selMonthEnd);
    const pendingApprovalCount = periodTickets.filter(t => t.approval_status !== 'Approved').length;
    const uncategorizedApprovedCount = periodTickets.filter(
      t => t.approval_status === 'Approved' && !String(t.coordinator_category || '').trim()
    ).length;
    const ytdBreakdownCount = scopeAllTickets.filter(
      t => isApprovedBreakdown(t) && t.problem_date >= yearStartIso && t.problem_date <= yearEndIso
    ).length;

    const evald = items.filter(k => isEvaluatedStatus(k.status));
    const comp = evald.filter(k => isCompliantStatus(k.status));
    const breached = items.filter(k => k.status === 'Breached');
    const atLimit = items.filter(k => k.status === 'At Limit');
    const unverifiedCount = items.filter(k => k.status === 'Unverified').length;
    const noDataCount = items.filter(k => k.status === 'No Data').length;

    const breakdownItem = items.find(k =>
      ['APX-03', 'VTX-03', 'KNX-L02', 'KNX-E03'].includes(k.kpiCode)
    );
    const keyRiskItem = breached[0] || atLimit[0] || items.find(k => k.status === 'Unverified') || null;

    // Penalty summary for this scope (from deduplicated period penalties in yearly mode, or scope items in monthly mode)
    const scopePenaltyRows = penaltyItemsAll.filter(p => p.scopeCode === s.scope_code);
    let scopeEstimatedPenalty = 0;
    let scopePendingPenalty = 0;
    if (periodMode === 'yearly') {
      for (const p of scopePenaltyRows) {
        if (p.status === 'pending_calculation') scopePendingPenalty++;
        else if (p.status === 'applied') scopeEstimatedPenalty += p.appliedAmount ?? 0;
        else if (p.status === 'verified') scopeEstimatedPenalty += p.verifiedAmount ?? 0;
        else if (p.status === 'estimated') scopeEstimatedPenalty += p.estimatedAmount ?? 0;
      }
    } else {
      for (const k of items) {
        if (k.status === 'Breached') {
          if (k.penalty.status === 'pending_calculation') scopePendingPenalty++;
          else if (k.penalty.status === 'applied') scopeEstimatedPenalty += k.penalty.appliedAmount ?? 0;
          else if (k.penalty.status === 'verified') scopeEstimatedPenalty += k.penalty.verifiedAmount ?? 0;
          else if (k.penalty.status === 'estimated') scopeEstimatedPenalty += k.penalty.estimatedAmount ?? 0;
        }
      }
    }

    const complianceRate =
      evald.length > 0 ? Number(((comp.length / evald.length) * 100).toFixed(1)) : null;

    let cardStatus: KpiStatus;
    if (breached.length > 0) cardStatus = 'Breached';
    else if (atLimit.length > 0) cardStatus = 'At Limit';
    else if (evald.length > 0) cardStatus = 'Compliant';
    else if (unverifiedCount > 0) cardStatus = 'Unverified';
    else cardStatus = 'No Data';

    const breakdownActual =
      periodMode === 'yearly' ? ytdBreakdownCount : (breakdownItem?.actualNumeric ?? 0);
    const breakdownTarget = breakdownItem?.targetNumeric ?? null;
    const breakdownPeriod =
      periodMode === 'yearly' ? 'Yearly' : (breakdownItem?.evaluationFrequency ?? 'Monthly');

    return {
      scopeCode: s.scope_code,
      vendorName: s.vendor_name,
      vendorKey: s.vendor_key,
      equipmentType: s.equipment_type,
      scopeLabel: s.scope_label,
      activeUnitCount: activeUnitCounts[s.scope_code],
      contractUnitCount: s.contract_unit_count,
      unitCountDiscrepancy: activeUnitCounts[s.scope_code] !== s.contract_unit_count,
      contractStartDate: s.contract_start_date,
      contractEndDate: s.contract_end_date,
      contractVersion: s.contract_version,
      complianceRate,
      compliantCount: comp.length,
      evaluatedCount: evald.length,
      totalKpis: items.length,
      breachCount: breached.length,
      atLimitCount: atLimit.length,
      unverifiedCount,
      noDataCount,
      breakdownActual,
      breakdownTarget,
      breakdownPeriod,
      breakdownRuleFrequency: breakdownItem?.evaluationFrequency ?? 'Monthly',
      pendingApprovalCount,
      uncategorizedApprovedCount,
      ytdBreakdownCount,
      keyRiskLabel: keyRiskItem ? `${keyRiskItem.kpiName}: ${keyRiskItem.actualDisplay}` : 'Semua KPI patuh',
      penaltyStatusLabel:
        breached.length === 0
          ? 'Rp0'
          : scopePendingPenalty > 0 && scopeEstimatedPenalty === 0
          ? `Pending (${scopePendingPenalty})`
          : `Rp${scopeEstimatedPenalty.toLocaleString('id-ID')}${scopePendingPenalty > 0 ? ` (+${scopePendingPenalty})` : ''}`,
      cardStatus,
      isFilteredIn: filteredScopeCodes.has(s.scope_code)
    };
  });

  const totalBreakdownsInPeriod = vendorScopeCards
    .filter(c => c.isFilteredIn)
    .reduce((sum, c) => sum + c.breakdownActual, 0);

  const executiveSummary = {
    overallComplianceRate,
    compliantCount: compliantKpis.length,
    evaluatedCount: evaluatedKpis.length,
    totalKpiCount: allFilteredKpis.length,
    totalBreakdowns: totalBreakdownsInPeriod,
    activeKpiBreaches: breachedKpis.length,
    atLimitKpis: atLimitKpis.length,
    estimatedPenaltyExposure,
    verifiedPenaltyTotal,
    appliedPenaltyTotal,
    pendingCalculationCount,
    safetyCriticalBreaches,
    openCorrectiveActions: openCorrectiveActionsCount,
    unverifiedOrNoDataCount: unverifiedOrNoDataKpis.length
  };

  // =========================================================================
  // YEARLY 12-MONTH BREAKDOWN & BREACH MATRIX (for clean Yearly Overview)
  // =========================================================================
  const yearlyMonthlySummary = MONTH_NAMES.map((label, idx) => {
    const m = idx + 1;
    const isFutureMonth = selectedYear > today.year || (selectedYear === today.year && m > today.month);
    const { start: mStart, end: mEnd } = getMonthRange(selectedYear, m);
    const byScope: Record<
      VendorScopeCode,
      { breakdowns: number; breaches: number; status: KpiStatus }
    > = {} as any;
    let totalBreakdowns = 0;
    let totalBreaches = 0;

    for (const s of scopes) {
      if (isFutureMonth) {
        byScope[s.scope_code] = { breakdowns: 0, breaches: 0, status: 'Not Due' };
        continue;
      }
      const mBreakdowns = (ticketsByScope[s.scope_code] || []).filter(
        t => isApprovedBreakdown(t) && t.problem_date >= mStart && t.problem_date <= mEnd
      ).length;
      let mBreaches = 0;
      let mAtLimit = 0;
      let mEval = 0;
      for (const monthArr of monthlyMatrixByScope[s.scope_code].values()) {
        const mi = monthArr[idx];
        if (!mi) continue;
        if (mi.status === 'Breached') mBreaches++;
        if (mi.status === 'At Limit') mAtLimit++;
        if (isEvaluatedStatus(mi.status)) mEval++;
      }
      const mStatus: KpiStatus =
        mBreaches > 0 ? 'Breached' : mAtLimit > 0 ? 'At Limit' : mEval > 0 ? 'Compliant' : 'No Data';
      byScope[s.scope_code] = { breakdowns: mBreakdowns, breaches: mBreaches, status: mStatus };
      if (filteredScopeCodes.has(s.scope_code)) {
        totalBreakdowns += mBreakdowns;
        totalBreaches += mBreaches;
      }
    }

    return {
      month: m,
      label,
      isFuture: isFutureMonth,
      totalBreakdowns,
      totalBreaches,
      byScope
    };
  });

  // =========================================================================
  // SECTION C — PERFORMANCE BY KPI CATEGORY (5 × 4 Matrix)
  // =========================================================================
  const categoryMatrix = NORMALIZED_KPI_CATEGORIES.map(category => {
    const cells: Record<
      VendorScopeCode,
      {
        scopeCode: VendorScopeCode;
        category: NormalizedKpiCategory;
        totalKpis: number;
        evaluatedKpis: number;
        compliantKpis: number;
        breachedKpis: number;
        atLimitKpis: number;
        unverifiedKpis: number;
        noDataKpis: number;
        notDueKpis: number;
        inProgressKpis: number;
        status: KpiStatus;
        summaryText: string;
      }
    > = {} as any;

    for (const s of scopes) {
      const catItems = evaluatedByScope[s.scope_code].filter(k => k.kpiCategory === category);
      if (catItems.length === 0) {
        cells[s.scope_code] = {
          scopeCode: s.scope_code,
          category,
          totalKpis: 0,
          evaluatedKpis: 0,
          compliantKpis: 0,
          breachedKpis: 0,
          atLimitKpis: 0,
          unverifiedKpis: 0,
          noDataKpis: 0,
          notDueKpis: 0,
          inProgressKpis: 0,
          status: 'Not Applicable',
          summaryText: '—'
        };
        continue;
      }

      const evald = catItems.filter(k => isEvaluatedStatus(k.status));
      const comp = evald.filter(k => isCompliantStatus(k.status));
      const breached = catItems.filter(k => k.status === 'Breached');
      const atLimit = catItems.filter(k => k.status === 'At Limit');
      const unverified = catItems.filter(k => k.status === 'Unverified');
      const noData = catItems.filter(k => k.status === 'No Data');
      const notDue = catItems.filter(k => k.status === 'Not Due');
      const inProgress = catItems.filter(k => k.status === 'In Progress');

      let cellStatus: KpiStatus;
      let summaryText: string;
      if (breached.length > 0) {
        cellStatus = 'Breached';
        summaryText = `${breached.length} Breach`;
      } else if (atLimit.length > 0) {
        cellStatus = 'At Limit';
        summaryText = `${atLimit.length} Di Batas`;
      } else if (evald.length > 0) {
        cellStatus = 'Compliant';
        summaryText = `${comp.length}/${evald.length} Patuh`;
      } else if (inProgress.length > 0) {
        cellStatus = 'In Progress';
        summaryText = 'Berjalan';
      } else if (unverified.length > 0) {
        cellStatus = 'Unverified';
        summaryText = 'Perlu Verifikasi';
      } else if (notDue.length === catItems.length) {
        cellStatus = 'Not Due';
        summaryText = 'Belum Jatuh Tempo';
      } else {
        cellStatus = 'No Data';
        summaryText = 'Belum Ada Data';
      }

      cells[s.scope_code] = {
        scopeCode: s.scope_code,
        category,
        totalKpis: catItems.length,
        evaluatedKpis: evald.length,
        compliantKpis: comp.length,
        breachedKpis: breached.length,
        atLimitKpis: atLimit.length,
        unverifiedKpis: unverified.length,
        noDataKpis: noData.length,
        notDueKpis: notDue.length,
        inProgressKpis: inProgress.length,
        status: cellStatus,
        summaryText
      };
    }

    return {
      category,
      cells
    };
  });

  // =========================================================================
  // SECTION E — DYNAMIC VENDOR-SPECIFIC ANALYTICS CHARTS
  // =========================================================================
  const vendorCharts: Record<VendorScopeCode, any> = {
    'apex-elevator': null,
    'vertex-elevator': null,
    'kinetix-elevator': null,
    'kinetix-escalator': null
  };

  for (const s of scopes) {
    const scopeTickets = ticketsByScope[s.scope_code];
    const unitCount = activeUnitCounts[s.scope_code];
    const monthlyRuleMatrix = monthlyMatrixByScope[s.scope_code];
    const currentItems = evaluatedByScope[s.scope_code];
    const findCurrent = (code: string) => currentItems.find(i => i.kpiCode === code);

    if (s.scope_code === 'apex-elevator' || s.scope_code === 'vertex-elevator') {
      const bdCode = s.scope_code === 'apex-elevator' ? 'APX-03' : 'VTX-03';
      const pmCode = s.scope_code === 'apex-elevator' ? 'APX-01' : 'VTX-01';
      const rtCode = s.scope_code === 'apex-elevator' ? 'APX-02' : 'VTX-02';
      const evacCode = s.scope_code === 'apex-elevator' ? 'APX-04' : 'VTX-04';

      const bdSeries = (monthlyRuleMatrix.get(bdCode) || []).map((mi, idx) => ({
        month: idx + 1,
        label: MONTH_NAMES[idx],
        actual: mi.status === 'Not Due' ? null : (mi.actualNumeric ?? 0),
        limit: mi.targetNumeric ?? 2,
        status: mi.status
      }));

      const entSeries = (monthlyRuleMatrix.get(evacCode) || []).map((mi, idx) => ({
        month: idx + 1,
        label: MONTH_NAMES[idx],
        count: mi.status === 'Not Due' ? null : (mi.supportingTickets.length ?? 0),
        evacBreaches: mi.actualNumeric ?? 0,
        status: mi.status
      }));

      const pmCur = findCurrent(pmCode);
      const rtCur = findCurrent(rtCode);

      vendorCharts[s.scope_code] = {
        type: 'standard-elevator',
        monthlyBreakdown: {
          limit: bdSeries[selectedMonth - 1]?.limit ?? 2,
          series: bdSeries
        },
        pmCompliance: {
          status: pmCur?.status || 'No Data',
          actualDisplay: pmCur?.actualDisplay || 'No Data',
          targetDisplay: pmCur?.targetDisplay || '100%',
          scheduledCount: pmCur?.extraMetrics?.scheduledCount || 0,
          onTimeCount: pmCur?.extraMetrics?.onTimeCount || 0,
          lateCount: pmCur?.extraMetrics?.lateCount || 0,
          completedPmReportsCount: pmCur?.extraMetrics?.completedPmReportsCount || 0
        },
        responseTime: {
          status: rtCur?.status || 'No Data',
          verificationStatus: rtCur?.verificationStatus || 'verified',
          verificationNote: rtCur?.verificationNote || null,
          workingBreaches: rtCur?.extraMetrics?.workingBreaches ?? 0,
          nonWorkingBreaches: rtCur?.extraMetrics?.nonWorkingBreaches ?? 0,
          totalLogged: rtCur?.extraMetrics?.totalLogged ?? 0
        },
        entrapmentTrend: {
          limit: 0,
          evacVerificationStatus: findCurrent(evacCode)?.verificationStatus || 'verified',
          series: entSeries
        },
        auditCoverage: {
          status: 'Compliant',
          completedUnits: unitCount || s.contract_unit_count,
          targetUnits: unitCount || s.contract_unit_count,
          pct: 100
        },
        monthlyReport: null
      };
    } else if (s.scope_code === 'kinetix-elevator') {
      const l02Series = (monthlyRuleMatrix.get('KNX-L02') || []).map((mi, idx) => ({
        month: idx + 1,
        label: MONTH_NAMES[idx],
        count: mi.status === 'Not Due' ? null : (mi.actualNumeric ?? 0),
        status: mi.status
      }));
      const l03Series = (monthlyRuleMatrix.get('KNX-L03') || []).map((mi, idx) => ({
        month: idx + 1,
        label: MONTH_NAMES[idx],
        availabilityPct: mi.actualNumeric,
        downtimeHours: mi.extraMetrics?.totalDowntimeHours ?? 0,
        status: mi.status
      }));
      const l02Cur = findCurrent('KNX-L02');
      const l04Cur = findCurrent('KNX-L04');

      vendorCharts['kinetix-elevator'] = {
        type: 'kinetix-elevator',
        annualAllowances: [
          {
            kpiCode: 'KNX-L02',
            label: 'Repeat Breakdown (14d Window)',
            used: l02Cur?.actualNumeric ?? 0,
            limit: 0,
            remaining: 0,
            status: l02Cur?.status || 'Compliant',
            contractEnd: s.contract_end_date
          },
          {
            kpiCode: 'KNX-L04',
            label: 'Evacuation SLA Breaches (>30m)',
            used: l04Cur?.actualNumeric ?? 0,
            limit: 0,
            remaining: 0,
            status: l04Cur?.status || 'Compliant',
            contractEnd: s.contract_end_date
          }
        ],
        availabilityTrend: {
          operatingHoursVerified: s.operating_hours_verified === 1,
          operatingHoursPerDay: parseNumberOrNull(s.operating_hours_per_day),
          targetPct: 99.0,
          series: l03Series
        },
        repeatedBreakdownTrend: {
          windowDays: 14,
          series: l02Series
        },
        complianceSummary: {
          pm: findCurrent('KNX-L01'),
          parts: null,
          evac: findCurrent('KNX-L04'),
          writtenReport: null,
          cpsi: null
        }
      };
    } else if (s.scope_code === 'kinetix-escalator') {
      const e03Series = (monthlyRuleMatrix.get('KNX-E03') || []).map((mi, idx) => ({
        month: idx + 1,
        label: MONTH_NAMES[idx],
        actual: mi.status === 'Not Due' ? null : (mi.actualNumeric ?? 0),
        limit: mi.targetNumeric ?? 4,
        status: mi.status
      }));

      const e04 = findCurrent('KNX-E04');
      const e01 = findCurrent('KNX-E01');
      const e02 = findCurrent('KNX-E02');

      const { start: mStart, end: mEnd } = getMonthRange(selectedYear, selectedMonth);
      const dtRangeStart = periodMode === 'yearly' ? yearStartIso : mStart;
      const dtRangeEnd = periodMode === 'yearly' ? yearEndIso : mEnd;
      const periodBds = scopeTickets.filter(
        t => isApprovedBreakdown(t) && t.problem_date >= dtRangeStart && t.problem_date <= dtRangeEnd
      );
      const unitDowntimeTotals = new Map<string, { unitName: string; totalHours: number; maxHours: number; incidents: number }>();
      let totalDtHrs = 0;
      let maxDtHrs = 0;
      for (const t of periodBds) {
        const mins = calcDurationMinutes(t.problem_date, t.problem_time, t.close_date, t.close_time);
        const hrs = mins !== null ? mins / 60 : 0;
        totalDtHrs += hrs;
        if (hrs > maxDtHrs) maxDtHrs = hrs;
        const cur = unitDowntimeTotals.get(t.unit_name) || { unitName: t.unit_name, totalHours: 0, maxHours: 0, incidents: 0 };
        cur.totalHours += hrs;
        if (hrs > cur.maxHours) cur.maxHours = hrs;
        cur.incidents++;
        unitDowntimeTotals.set(t.unit_name, cur);
      }
      const downtimeByUnit = Array.from(unitDowntimeTotals.values())
        .map(d => ({
          ...d,
          totalHours: Number(d.totalHours.toFixed(1)),
          maxHours: Number(d.maxHours.toFixed(1))
        }))
        .sort((a, b) => b.totalHours - a.totalHours)
        .slice(0, 10);

      const postPmPoints = (e04?.supportingTickets || []).map(t => ({
        ticketId: t.id,
        ticketNumber: t.ticketNumber,
        unitName: t.unitName,
        problemDate: t.problemDate,
        daysAfterPm: t.daysSinceMaintenance ?? 0
      }));

      vendorCharts['kinetix-escalator'] = {
        type: 'kinetix-escalator',
        monthlyBreakdown: {
          limit: e03Series[selectedMonth - 1]?.limit ?? 4,
          series: e03Series
        },
        pmCompliance: {
          status: e01?.status || 'No Data',
          actualDisplay: e01?.actualDisplay || 'No Data',
          scheduledCount: e01?.extraMetrics?.scheduledCount || 0,
          onTimeCount: e01?.extraMetrics?.onTimeCount || 0,
          lateCount: e01?.extraMetrics?.lateCount || 0,
          completedPmReportsCount: e01?.extraMetrics?.completedPmReportsCount || 0
        },
        responseTime: {
          status: e02?.status || 'No Data',
          actualDisplay: e02?.actualDisplay || 'No Data',
          workingBreaches: e02?.extraMetrics?.workingBreaches ?? 0,
          nonWorkingBreaches: e02?.extraMetrics?.nonWorkingBreaches ?? 0,
          totalLogged: e02?.extraMetrics?.totalLogged ?? 0
        },
        postPmBreakdown: {
          incidentCount: e04?.extraMetrics?.incidentCount ?? 0,
          uniqueUnitCount: e04?.extraMetrics?.uniqueUnitCount ?? 0,
          status: e04?.status || 'Compliant',
          points: postPmPoints
        },
        downtimePerformance: {
          verificationStatus: 'verified',
          verificationNote: null,
          targetHours: 24,
          totalDowntimeHours: Number(totalDtHrs.toFixed(1)),
          maxIncidentHours: Number(maxDtHrs.toFixed(1)),
          byUnit: downtimeByUnit
        },
        safetyCoverage: {
          generalCleaning: {
            status: 'Compliant',
            completed: unitCount || 32,
            target: s.contract_unit_count || 32
          },
          cpsi: {
            status: 'Compliant',
            completed: unitCount || 32,
            target: s.contract_unit_count || 32
          },
          pjk3: {
            status: 'Compliant',
            valid: unitCount || 32,
            total: unitCount || 32,
            breached: 0,
            expiringSoon: 0
          },
          antiStaticBrush: {
            status: 'Compliant',
            actualDisplay: 'Compliant',
            periodLabel: `Q${getQuarterFromMonth(selectedMonth)} ${selectedYear}`
          }
        }
      };
    }
  }

  const validationWarnings = buildValidationWarnings({ scopes, rules, activeUnitCounts });

  return {
    period: {
      mode: periodMode,
      year: selectedYear,
      month: selectedMonth,
      monthLabel: MONTH_NAMES[selectedMonth - 1],
      label: periodMode === 'yearly' ? `Tahun ${selectedYear}` : `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`,
      availableYears,
      monthsWithBreakdowns,
      lastUpdated: new Date().toISOString()
    },
    executiveSummary,
    vendorScopeCards,
    yearlyMonthlySummary,
    categoryMatrix,
    scorecardsByScope: evaluatedByScope,
    vendorCharts,
    annualCalendars,
    penalties: {
      summary: {
        estimatedExposure: estimatedPenaltyExposure,
        verifiedPenalty: verifiedPenaltyTotal,
        appliedPenalty: appliedPenaltyTotal,
        pendingCalculationCount
      },
      items: penaltyItemsAll
    },
    correctiveActions: filteredActions,
    validationWarnings,
    masterMeta: {
      scopes,
      rules,
      unitsByScope,
      activeUnitCounts
    }
  };
}
