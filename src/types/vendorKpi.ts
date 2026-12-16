export type VendorKpiPeriodMode = 'monthly' | 'yearly';

export type VendorScopeCode =
  | 'apex-elevator'
  | 'vertex-elevator'
  | 'kinetix-elevator'
  | 'kinetix-escalator';

export type NormalizedKpiCategory =
  | 'Maintenance & Service Compliance'
  | 'Responsiveness'
  | 'Reliability & Availability'
  | 'Safety & User Impact'
  | 'Reporting & Governance';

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

export interface VendorScopeCardData {
  scopeCode: VendorScopeCode;
  vendorName: string;
  vendorKey: 'APEX' | 'VERTEX' | 'KINETIX';
  equipmentType: 'Elevator' | 'Eskalator';
  scopeLabel: string;
  activeUnitCount: number;
  contractUnitCount: number;
  unitCountDiscrepancy: boolean;
  contractStartDate: string;
  contractEndDate: string;
  contractVersion: string;
  complianceRate: number | null;
  compliantCount: number;
  evaluatedCount: number;
  totalKpis: number;
  breachCount: number;
  atLimitCount: number;
  unverifiedCount: number;
  noDataCount: number;
  breakdownActual: number;
  breakdownTarget: number | null;
  breakdownPeriod: string;
  breakdownRuleFrequency?: string;
  pendingApprovalCount?: number;
  uncategorizedApprovedCount?: number;
  ytdBreakdownCount?: number;
  keyRiskLabel: string;
  penaltyStatusLabel: string;
  cardStatus: KpiStatus;
  isFilteredIn: boolean;
}

export interface CategoryMatrixCell {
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

export interface CategoryMatrixRow {
  category: NormalizedKpiCategory;
  cells: Record<VendorScopeCode, CategoryMatrixCell>;
}

export interface AnnualCalendarMonthCell {
  month: number;
  monthLabel: string;
  status: KpiStatus;
  actualDisplay: string;
  targetDisplay: string;
  statusReason: string;
  evaluationPeriodLabel: string;
}

export interface AnnualCalendarRow {
  kpiCode: string;
  kpiName: string;
  kpiCategory: NormalizedKpiCategory;
  evaluationFrequency: string;
  months: AnnualCalendarMonthCell[];
}

export interface PenaltyItemRow {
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
}

export interface CorrectiveActionItem {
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

export interface ContractValidationWarning {
  id: number;
  severity: 'warning' | 'info' | 'resolved';
  scopeCode: VendorScopeCode;
  kpiCode: string | null;
  title: string;
  description: string;
  resolved: boolean;
}

export interface ContractScopeMaster {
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

export interface KpiRuleMaster {
  id: number;
  kpi_code: string;
  scope_code: VendorScopeCode;
  vendor_key: string;
  equipment_type: string;
  kpi_name: string;
  kpi_category: NormalizedKpiCategory;
  contractual_description: string;
  methodology: string;
  evaluation_frequency: string;
  penalty_evaluation_frequency: string;
  target_type: string;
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
}

export interface SupplementalRecordItem {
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
}

export interface YearlyMonthlySummaryRow {
  month: number;
  label: string;
  isFuture: boolean;
  totalBreakdowns: number;
  totalBreaches: number;
  byScope: Record<
    VendorScopeCode,
    {
      breakdowns: number;
      breaches: number;
      status: KpiStatus;
    }
  >;
}

export interface VendorKpiDashboardPayload {
  period: {
    mode: VendorKpiPeriodMode;
    year: number;
    month: number;
    monthLabel: string;
    label: string;
    availableYears: number[];
    monthsWithBreakdowns?: Array<{
      month: number;
      label: string;
      count: number;
      escalatorCount: number;
      elevatorCount: number;
    }>;
    lastUpdated: string;
  };
  executiveSummary: {
    overallComplianceRate: number | null;
    compliantCount: number;
    evaluatedCount: number;
    totalKpiCount: number;
    totalBreakdowns?: number;
    activeKpiBreaches: number;
    atLimitKpis: number;
    estimatedPenaltyExposure: number;
    verifiedPenaltyTotal: number;
    appliedPenaltyTotal: number;
    pendingCalculationCount: number;
    safetyCriticalBreaches: number;
    openCorrectiveActions: number;
    unverifiedOrNoDataCount: number;
  };
  vendorScopeCards: VendorScopeCardData[];
  yearlyMonthlySummary?: YearlyMonthlySummaryRow[];
  categoryMatrix: CategoryMatrixRow[];
  scorecardsByScope: Record<VendorScopeCode, EvaluatedKpiItem[]>;
  vendorCharts: Record<VendorScopeCode, any>;
  annualCalendars: Record<VendorScopeCode, AnnualCalendarRow[]>;
  penalties: {
    summary: {
      estimatedExposure: number;
      verifiedPenalty: number;
      appliedPenalty: number;
      pendingCalculationCount: number;
    };
    items: PenaltyItemRow[];
  };
  correctiveActions: CorrectiveActionItem[];
  validationWarnings: ContractValidationWarning[];
  masterMeta: {
    scopes: ContractScopeMaster[];
    rules: KpiRuleMaster[];
    unitsByScope: Record<VendorScopeCode, string[]>;
    activeUnitCounts: Record<VendorScopeCode, number>;
  };
}

export const SCOPE_SHORT_LABELS: Record<VendorScopeCode, string> = {
  'apex-elevator': 'ApexLift',
  'vertex-elevator': 'Vertex',
  'kinetix-elevator': 'Kinetix Lift',
  'kinetix-escalator': 'Kinetix Esc'
};

export const SCOPE_ORDER: VendorScopeCode[] = [
  'apex-elevator',
  'vertex-elevator',
  'kinetix-elevator',
  'kinetix-escalator'
];

export function formatIdr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatEquipmentDisplay(eq: string): string {
  return eq.toLowerCase().includes('esk') ? 'Escalator' : 'Elevator';
}

export function getKpiStatusBadgeClass(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30 dark:bg-[#16A34A]/20 dark:text-[#4ADE80] dark:border-[#16A34A]/40';
    case 'At Limit':
      return 'bg-[#F59E0B]/12 text-[#B45309] border-[#F59E0B]/35 dark:bg-[#F59E0B]/20 dark:text-[#FBBF24] dark:border-[#F59E0B]/40';
    case 'Breached':
      return 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30 dark:bg-[#DC2626]/20 dark:text-[#F87171] dark:border-[#DC2626]/40';
    case 'In Progress':
      return 'bg-[#2563EB]/10 text-[#1D4ED8] border-[#2563EB]/30 dark:bg-[#2563EB]/20 dark:text-[#60A5FA] dark:border-[#2563EB]/40';
    case 'Not Due':
    case 'Not Applicable':
      return 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0] dark:bg-[#1B2B41] dark:text-[#94A3B8] dark:border-[#2A3F5A]';
    case 'Unverified':
      return 'bg-white text-[#B45309] border-[#F59E0B]/60 border-dashed dark:bg-[#0F1B2D] dark:text-[#FBBF24] dark:border-[#F59E0B]/50';
    case 'No Data':
    default:
      return 'bg-white text-[#64748B] border-[#CBD5E1] border-dashed dark:bg-[#0F1B2D] dark:text-[#94A3B8] dark:border-[#334155]';
  }
}

export function getCalendarCellClass(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return 'bg-[#16A34A] text-white border-[#16A34A] hover:brightness-110';
    case 'At Limit':
      return 'bg-[#F59E0B] text-white border-[#F59E0B] hover:brightness-110';
    case 'Breached':
      return 'bg-[#DC2626] text-white border-[#DC2626] hover:brightness-110';
    case 'In Progress':
      return 'bg-[#2563EB] text-white border-[#2563EB] hover:brightness-110';
    case 'Not Due':
    case 'Not Applicable':
      return 'bg-[#E2E8F0] text-[#64748B] border-[#CBD5E1] dark:bg-[#1E2E45] dark:text-[#7C93B0] dark:border-[#2C425E]';
    case 'Unverified':
      return 'bg-white text-[#B45309] border-[#F59E0B] border-dashed dark:bg-[#0F1B2D] dark:text-[#FBBF24] dark:border-[#F59E0B]/70';
    case 'No Data':
    default:
      return 'bg-white text-[#94A3B8] border-[#CBD5E1] border-dashed dark:bg-[#0F1B2D] dark:text-[#64748B] dark:border-[#334155]';
  }
}

export function getStatusDotColor(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return '#16A34A';
    case 'At Limit':
      return '#F59E0B';
    case 'Breached':
      return '#DC2626';
    case 'In Progress':
      return '#2563EB';
    case 'Unverified':
      return '#F59E0B';
    default:
      return '#94A3B8';
  }
}

export function getKpiStatusTextClass(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return 'text-[#15803D] dark:text-[#4ADE80]';
    case 'At Limit':
      return 'text-[#B45309] dark:text-[#FBBF24]';
    case 'Breached':
      return 'text-[#B91C1C] dark:text-[#F87171]';
    case 'In Progress':
      return 'text-[#1D4ED8] dark:text-[#60A5FA]';
    case 'Unverified':
      return 'text-[#B45309] dark:text-[#FBBF24]';
    default:
      return 'text-[#64748B] dark:text-[#94A3B8]';
  }
}

export function getKpiStatusLabel(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return 'Patuh';
    case 'At Limit':
      return 'Di Batas';
    case 'Breached':
      return 'Breach';
    case 'In Progress':
      return 'Berjalan';
    case 'Not Due':
      return 'Belum Jatuh Tempo';
    case 'Not Applicable':
      return '—';
    case 'Unverified':
      return 'Perlu Verifikasi';
    case 'No Data':
    default:
      return 'Belum Ada Data';
  }
}

export function formatCompactActual(item: EvaluatedKpiItem): string {
  const raw = (item.actualDisplay || '').trim();
  if (!raw || item.status === 'No Data' || item.status === 'Not Due' || item.status === 'Not Applicable') {
    return '—';
  }
  if (item.status === 'Unverified') {
    if (item.actualNumeric !== null && item.actualNumeric === 0) {
      return '0';
    }
    return '—';
  }
  if (item.kpiCode === 'KNX-E04' && item.actualNumeric !== null) {
    return item.uniqueAffectedUnitCount > 0
      ? `${item.actualNumeric} (${item.uniqueAffectedUnitCount} unit)`
      : String(item.actualNumeric);
  }
  if (item.kpiCode === 'KNX-L03' && item.actualNumeric !== null) {
    return `${item.actualNumeric.toFixed(2)}%`;
  }
  if (/^\d+\s*\/\s*\d+\s*YTD$/i.test(raw)) {
    return raw.replace(/\s*YTD$/i, '');
  }
  if (/^(\d+)\s+(incident|incidents|breach|breaches|event|events)$/i.test(raw)) {
    return raw.split(/\s+/)[0];
  }
  if (/^(\d+)\s+total\s+\((\d+)\s+bln breach\)$/i.test(raw)) {
    const m = raw.match(/^(\d+)\s+total\s+\((\d+)\s+bln breach\)$/i);
    return m ? `${m[1]} (${m[2]} bln)` : raw;
  }
  if (/^(\d+)\s+total$/i.test(raw)) {
    return raw.split(/\s+/)[0];
  }
  if (/^(\d+)\s+kejadian\s+\((\d+)\s+bln breach\)$/i.test(raw)) {
    const m = raw.match(/^(\d+)\s+kejadian\s+\((\d+)\s+bln breach\)$/i);
    return m ? `${m[1]} (${m[2]} bln)` : raw;
  }
  if (/^(\d+)\s+kejadian$/i.test(raw)) {
    return raw.split(/\s+/)[0];
  }
  return raw;
}

export function formatCompactTarget(item: EvaluatedKpiItem): string {
  const code = item.kpiCode;
  if (code === 'APX-03' || code === 'VTX-03' || code === 'KNX-E03') {
    return item.targetNumeric !== null ? `≤ ${item.targetNumeric}/bln` : item.targetDisplay;
  }
  if (code === 'APX-01' || code === 'VTX-01' || code === 'KNX-L01') return '100% (±7h)';
  if (code === 'KNX-E01') return '100% (±5h)';
  if (code === 'APX-02' || code === 'VTX-02' || code === 'KNX-E02') return '≤ 30 mnt';
  if (code === 'APX-04' || code === 'VTX-04' || code === 'KNX-L04') return '0 (>30m)';
  if (code === 'KNX-L02') return '0 (≤14h)';
  if (code === 'KNX-L03') return '≥ 99,0%';
  if (code === 'KNX-E04') return '0 (0–10h PM)';
  return item.targetDisplay;
}
