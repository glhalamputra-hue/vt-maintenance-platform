export type UserRole = 'Admin' | 'Coordinator' | 'Teknisi' | 'Vendor';
export type CoordinatorCategory = 'Inconvenience' | 'Breakdown' | 'Eksternal';

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  is_active?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Vendor {
  id: number;
  name: string;
  unit_type: 'Elevator' | 'Eskalator';
  is_active: number;
}

export interface Unit {
  id: number;
  name: string;
  vendor_id: number;
  vendor_name?: string;
  unit_type: 'Elevator' | 'Eskalator';
  area?: string | null;
  is_active: number;
}

export interface ProblemType {
  id: number;
  name: string;
  description?: string;
  is_active: number;
}

export interface BreakdownType {
  id: number;
  name: string;
  is_active: number;
}

export interface ProblemDetail {
  id: number;
  problem_type_id: number;
  breakdown_type_id?: number | null;
  name: string;
  unit_type?: 'Elevator' | 'Eskalator';
  vendor_id?: number | null;
  applicable_vendor?: string | null;
  problem_type_name?: string | null;
  breakdown_type_name?: string | null;
  is_active: number;
}

export type UnitFinding = ProblemDetail;

export interface ErrorCode {
  id: number;
  code: string;
  description?: string;
  is_active: number;
}

export interface ComponentItem {
  id: number;
  name: string;
  unit_type?: 'Elevator' | 'Eskalator';
  sort_order: number;
  is_active: number;
}

export interface StatusHistory {
  id: number;
  ticket_id: number;
  from_status: string;
  to_status: string;
  changed_by_name: string;
  changed_by_user_id: number;
  notes?: string;
  created_at: string;
}

export interface ClosureHistory {
  id: number;
  ticket_id: number;
  progress: string;
  error_code?: string | null;
  component?: string | null;
  closed_by: string;
  close_date: string;
  close_time: string;
  closed_at: string;
  reopened_at?: string | null;
  reopened_by?: string | null;
  reopened_reason?: string | null;
}

export interface Ticket {
  id: number;
  ticket_number: string;
  problem_date: string;
  problem_time: string;
  unit_type: 'Elevator' | 'Eskalator';
  vendor_id: number;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  unit_area?: string | null;
  problem_type_id: number;
  problem_type_name: string;
  breakdown_type_id?: number | null;
  breakdown_type_name?: string | null;
  problem_detail_text: string;
  additional_finding?: string | null;
  reporter_name: string;
  status: 'OPEN' | 'CLOSE';
  progress?: string | null;
  error_code?: string | null;
  component?: string | null;
  closed_by?: string | null;
  close_date?: string | null;
  close_time?: string | null;
  created_by_user_id: number;
  created_by_name?: string;
  closed_by_user_id?: number | null;
  closed_by_user_name?: string;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
  finding_category?: string | null;
  is_entrapment?: number | boolean | null;
  entrapment_passenger_count?: number | null;
  entrapment_duration?: string | null;
  is_escalator_shutdown?: number | boolean | null;
  last_pm_date?: string | null;
  approval_status?: 'Approved' | 'Pending Approval';
  approved_by?: string | null;
  approved_at?: string | null;
  coordinator_category?: CoordinatorCategory | null;
  categorized_by?: string | null;
  categorized_at?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  problem_details?: string[];
  status_histories?: StatusHistory[];
  closure_histories?: ClosureHistory[];
}

export interface DashboardSummary {
  overall: {
    total_problem: number;
    total_open: number;
    total_close: number;
  };
  vendorSummary: Array<{
    vendor_id: number;
    vendor_name: string;
    unit_type: string;
    total: number;
    open: number;
    close: number;
  }>;
  vendorGroups?: {
    vertex: {
      name: string;
      unit_type: string;
      total: number;
      open: number;
      close: number;
      elevatorCount: number;
      escalatorCount: number;
    };
    apex: {
      name: string;
      unit_type: string;
      total: number;
      open: number;
      close: number;
      elevatorCount: number;
      escalatorCount: number;
    };
    kinetix: {
      name: string;
      unit_type: string;
      total: number;
      open: number;
      close: number;
      elevatorCount: number;
      escalatorCount: number;
    };
  };
  problemTypeSummary: Array<{
    problem_type_id: number;
    name: string;
    count: number;
  }>;
  unitSummary: Array<{
    unit_id?: number;
    unit_name: string;
    vendor_id?: number;
    vendor_name: string;
    unit_type?: string;
    area?: string | null;
    total: number;
    open_count: number;
    close_count: number;
  }>;
  trend: Array<{
    date: string;
    total: number;
    open_count: number;
    close_count: number;
  }>;
  vendorTrend?: Array<{
    date: string;
    vendor_id: number;
    vendor_name: string;
    unit_type: string;
    total: number;
    open_count: number;
    close_count: number;
  }>;
  vendors?: Array<{
    id: number;
    name: string;
    unit_type: string;
    is_active: number;
  }>;
  analytics?: {
    recentTickets: Array<{
      id: number;
      ticket_number: string;
      problem_date: string;
      problem_time: string;
      unit_type: string;
      vendor_name: string;
      unit_name: string;
      status: string;
      problem_detail_text: string;
      reporter_name: string;
    }>;
    aging: {
      under24h: number;
      oneToThreeDays: number;
      overThreeDays: number;
      totalOpen: number;
    };
    areaDistribution: Array<{
      area: string;
      count: number;
    }>;
  };
  filter: {
    period: string;
    start_date: string | null;
    end_date: string | null;
  };
}

export interface AuditLog {
  id: number;
  user_id?: number | null;
  user_name: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details: string;
  ip_address?: string | null;
  created_at: string;
}

export type AppModule =
  | 'call-center'
  | 'part-replacement'
  | 'report-category'
  | 'preventive-maintenance'
  | 'vendor-kpi';

export type PartSourceCategory =
  | 'Call Center'
  | 'Preventive Maintenance'
  | 'Finding/Corrective Maintenance'
  | 'Breakdown'
  | 'Finding'
  | 'Temuan';

export type PartApprovalStatus = 'Approved' | 'Pending Approval' | 'Rejected';

export interface PartReplacementItem {
  id?: number;
  replacement_id?: number;
  component_name: string;
  quantity: number;
  unit: 'PCS' | 'SET';
}

export interface PartReplacement {
  id: number;
  report_number: string;
  replacement_date: string;
  unit_type: 'Elevator' | 'Eskalator';
  vendor_id: number;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  unit_area?: string | null;
  source_category: PartSourceCategory;
  source_ticket_id?: number | null;
  source_ticket_number?: string | null;
  technician_name: string;
  work_notes?: string | null;
  approval_status: PartApprovalStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  items: PartReplacementItem[];
  total_quantity?: number;
}

export interface PartTopComponentRow {
  component_name: string;
  report_count: number;
  occurrences: number;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
}

export interface PartDashboardSummary {
  kpis: {
    totalReports: number;
    approvedReports: number;
    pendingApprovalCount: number;
    rejectedReports: number;
    callCenterReports: number;
    manualReports: number;
    uniqueUnits: number;
    totalQuantity: number;
    totalPcs: number;
    totalSet: number;
  };
  topComponents: {
    all: PartTopComponentRow[];
    Elevator: PartTopComponentRow[];
    Eskalator: PartTopComponentRow[];
  };
  topUnits: Array<{
    unit_id: number;
    unit_name: string;
    unit_type: 'Elevator' | 'Eskalator';
    vendor_name: string;
    unit_area?: string | null;
    report_count: number;
    profile_total_reports?: number;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
    component_segments?: Array<{
      name: string;
      count: number;
      pct: number;
      is_others: boolean;
      details?: Array<{ name: string; count: number }>;
    }>;
  }>;
  vendorSummary: Array<{
    vendor_group: string;
    reports: number;
    total_qty: number;
    pcs_qty: number;
    set_qty: number;
    elevator_reports: number;
    escalator_reports: number;
  }>;
  unitTypeSplit: {
    Elevator: { reports: number; total_qty: number; pcs_qty: number; set_qty: number };
    Eskalator: { reports: number; total_qty: number; pcs_qty: number; set_qty: number };
  };
  overallDistribution?: {
    totalReports: number;
    totalPcs: number;
    totalSet: number;
    Elevator: { reports: number; total_qty: number; pcs_qty: number; set_qty: number; pct: number };
    Eskalator: { reports: number; total_qty: number; pcs_qty: number; set_qty: number; pct: number };
    rows: Array<{
      equipment: 'Elevator' | 'Escalator';
      vendor: string;
      reports: number;
      pcs_qty: number;
      set_qty: number;
    }>;
  };
  dailyTrend: Array<{
    date: string;
    label: string;
    reports: number;
    pm_reports: number;
    corrective_reports: number;
    total_qty: number;
  }>;
  monthlyTrend?: Array<{
    month: string;
    label: string;
    fullLabel: string;
    reports: number;
    pm_reports: number;
    corrective_reports: number;
    total_qty: number;
  }>;
  sourceDistribution: Array<{
    source_category: PartSourceCategory;
    reports: number;
    total_qty: number;
  }>;
  recentReplacements: PartReplacement[];
}

export interface PartSummaryUnitBreakdown {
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
  replacement_events?: UnitSummaryPartReplacementEvent[];
}

export interface PartSummaryRow {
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

export interface PartSummarySection {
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
  parts: PartSummaryRow[];
}

export interface PartSummaryResponse {
  generated_at: string;
  last_12m_cutoff: string;
  Eskalator: PartSummarySection;
  Elevator: PartSummarySection;
}

export interface UnitSummaryPartReplacementEvent {
  report_id: number;
  report_number: string;
  date: string;
  source_category: string;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
}

export interface UnitSummaryPartBreakdown {
  part_name: string;
  replacement_count: number;
  repeat_count: number;
  total_qty: number;
  pcs_qty: number;
  set_qty: number;
  first_replacement: string | null;
  latest_replacement: string | null;
  replacement_events?: UnitSummaryPartReplacementEvent[];
}

export interface UnitSummaryRow {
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

export interface UnitSummarySection {
  unit_type: 'Eskalator' | 'Elevator';
  total_fleet_units: number;
  replaced_units_count: number;
  total_replacements: number;
  total_repeat_replacements: number;
  replacements_last_12m: number;
  max_total_replacements: number;
  max_last_12m: number;
  series_list: string[];
  units: UnitSummaryRow[];
}

export interface UnitSummaryResponse {
  generated_at: string;
  last_12m_cutoff: string;
  Eskalator: UnitSummarySection;
  Elevator: UnitSummarySection;
}

export interface CategoryAnalyticsReportRow extends Ticket {
  duration_minutes: number | null;
}

export interface CategoryTopUnitRow {
  unit_id: number;
  unit_name: string;
  unit_type: 'Elevator' | 'Eskalator';
  vendor_name: string;
  unit_area: string | null;
  breakdown_count: number;
  inconvenience_count: number;
  eksternal_count: number;
  total_categorized: number;
  avg_mttr_minutes: number | null;
  last_breakdown_date: string | null;
  top_finding: string;
  escalator_shutdown_count: number;
  entrapment_count: number;
}

export interface CategoryFindingRow {
  name: string;
  count: number;
  breakdown_count: number;
  inconvenience_count: number;
  eksternal_count: number;
}

export interface CategoryMonthlySummaryPoint {
  month: string;
  label: string;
  fullLabel: string;
  breakdown: number;
  inconvenience: number;
  eksternal: number;
  postMaintenance10d: number;
  weekday: number;
  weekend: number;
}

export interface BreakdownCalendarTicket {
  id: number;
  ticket_number: string;
  problem_date: string;
  problem_time: string;
  close_date: string | null;
  close_time: string | null;
  unit_id: number;
  unit_name: string;
  unit_type: 'Elevator' | 'Eskalator';
  unit_area: string | null;
  vendor_name: string;
  finding_category: string;
  problem_detail_text: string;
  additional_finding: string | null;
  progress: string | null;
  error_code: string | null;
  component: string | null;
  last_pm_date: string | null;
  is_post_pm_10d: boolean;
  days_since_pm: number | null;
  is_escalator_shutdown: number;
  is_entrapment: number;
  closed_by: string | null;
  duration_minutes: number | null;
}

export interface BreakdownCalendarDay {
  date: string;
  dayType: 'weekday' | 'weekend' | 'holiday';
  isWeekendOrHoliday: boolean;
  holidayName: string | null;
  count: number;
  hasPostPm10d: boolean;
  postPm10dCount: number;
  tickets: BreakdownCalendarTicket[];
}

export interface BreakdownCalendarData {
  year: number;
  unitType: 'ALL' | 'Eskalator' | 'Elevator';
  availableYears: number[];
  holidays: Record<string, string>;
  monthCounts: Record<
    number,
    { total: number; weekday: number; weekendHoliday: number; postPm10d: number }
  >;
  totals: {
    totalIncidents: number;
    weekdayIncidents: number;
    weekendHolidayIncidents: number;
    postPm10dIncidents: number;
    activeDays: number;
    weekdayPct: number;
    weekendHolidayPct: number;
    postPm10dPct: number;
  };
  days: Record<string, BreakdownCalendarDay>;
}

export interface CategoryDashboardSummary {
  kpis: {
    totalCategorized: number;
    breakdownCount: number;
    breakdownPct: number;
    inconvenienceCount: number;
    inconveniencePct: number;
    eksternalCount: number;
    eksternalPct: number;
    needCategoryCount: number;
    postMaintenance10dCount?: number;
    postMaintenance10dPct?: number;
    breakdownMttrMinutes: number | null;
    breakdownMaxMinutes: number | null;
    breakdownEscalatorShutdownCount: number;
    breakdownEntrapmentCount: number;
    allEscalatorShutdownCount: number;
    allEntrapmentCount: number;
    breakdownUniqueUnitsCount: number;
    breakdownRecurringUnitsCount: number;
  };
  equipmentStatus?: {
    totalEquipment: number;
    runningEquipment: number;
    outOfService: number;
    runningPct: number;
    outOfServicePct: number;
  };
  monthlySummary?: CategoryMonthlySummaryPoint[];
  dayTypeTotals?: {
    weekday: number;
    weekend: number;
  };
  unitBreakdownStatus?: Array<{
    key: string;
    label: string;
    count: number;
    pct: number;
  }>;
  topErrorCodes?: Array<{
    code: string;
    count: number;
    description: string;
  }>;
  breakdownWithoutErrorCode?: number;
  recurringBreakdownUnits?: CategoryTopUnitRow[];
  unitHealthByArea?: Array<{
    area: string;
    totalUnits: number;
    healthyUnits: number;
    sickUnits: number;
    healthyPct: number;
  }>;
  breakdownTypes?: Array<{
    name: 'Elektrikal' | 'Elektronik' | 'Mekanikal';
    count: number;
    pct: number;
  }>;
  dailyTrend: Array<{
    date: string;
    total: number;
    breakdown: number;
    elevator_breakdown?: number;
    escalator_breakdown?: number;
    inconvenience: number;
    eksternal: number;
  }>;
  vendorSummary: Array<{
    vendor_group: 'VERTEX' | 'APEX' | 'KINETIX';
    total: number;
    breakdown: number;
    inconvenience: number;
    eksternal: number;
    elevator_breakdown: number;
    escalator_breakdown: number;
    avg_mttr_minutes: number | null;
  }>;
  unitTypeSplit: {
    Elevator: {
      total: number;
      breakdown: number;
      inconvenience: number;
      eksternal: number;
      breakdown_pct?: number;
      avg_mttr_minutes?: number | null;
      max_mttr_minutes?: number | null;
      unique_units?: number;
      recurring_units?: number;
      entrapment_count?: number;
      escalator_shutdown_count?: number;
    };
    Eskalator: {
      total: number;
      breakdown: number;
      inconvenience: number;
      eksternal: number;
      breakdown_pct?: number;
      avg_mttr_minutes?: number | null;
      max_mttr_minutes?: number | null;
      unique_units?: number;
      recurring_units?: number;
      entrapment_count?: number;
      escalator_shutdown_count?: number;
    };
  };
  areaDistribution: Array<{
    area: string;
    total: number;
    breakdown: number;
    inconvenience: number;
    eksternal: number;
  }>;
  topBreakdownUnits: CategoryTopUnitRow[];
  topBreakdownUnitsByType?: {
    Elevator: CategoryTopUnitRow[];
    Eskalator: CategoryTopUnitRow[];
  };
  topCategorizedUnits: CategoryTopUnitRow[];
  topFindings: {
    Breakdown: CategoryFindingRow[];
    all: CategoryFindingRow[];
    Inconvenience: CategoryFindingRow[];
    Eksternal: CategoryFindingRow[];
  };
  topComponents: {
    Breakdown: Array<{ name: string; count: number }>;
    all: Array<{ name: string; count: number }>;
    Inconvenience: Array<{ name: string; count: number }>;
    Eksternal: Array<{ name: string; count: number }>;
  };
  recentReports: CategoryAnalyticsReportRow[];
}

export type PmApprovalStatus = 'Pending Approval' | 'Approved' | 'Rejected';
export type PmFindingStatus = 'none' | 'yes' | 'unknown';

export interface PmActivityRecord {
  id?: number;
  pm_report_id?: number;
  component_name: string;
  locations: string[];
  activities: string[];
  is_replacement: boolean;
  quantity?: string | number | null;
  uom?: string;
}

export interface PmFindingRecord {
  id?: number;
  pm_report_id?: number;
  component_name: string;
  issue_condition: string;
  location?: string | null;
}

export interface PmReport {
  id: number;
  report_number: string;
  pm_date: string;
  unit_type: 'Eskalator' | 'Elevator';
  vendor_id: number;
  vendor_name: string;
  unit_id: number;
  unit_name: string;
  area?: string | null;
  pm_type: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  is_overnight: number;
  pic_gi_1: string;
  pic_gi_2?: string | null;
  vendor_technicians: string[];
  checklist_items: string[];
  finding_status: PmFindingStatus;
  outstanding?: string | null;
  note?: string | null;
  whatsapp_text: string;
  approval_status: PmApprovalStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  activities: PmActivityRecord[];
  findings: PmFindingRecord[];
  linked_part_replacement_id?: number | null;
  linked_part_report_number?: string | null;
  activity_count?: number;
  finding_count?: number;
  replacement_count?: number;
}

export interface PmMonthArchiveOption {
  month: string;
  total_reports: number;
  approved_units: number;
  covered_units: number;
}

export interface PmRemainingUnitItem {
  unit_id: number;
  unit_name: string;
  unit_type: 'Eskalator' | 'Elevator';
  area: string;
  vendor_id: number;
  vendor_name: string;
}

export interface PmCompletedUnitItem {
  unit_id: number;
  unit_name: string;
  unit_type: 'Eskalator' | 'Elevator';
  area: string;
  vendor_id: number;
  vendor_name: string;
  monthly_status: 'Approved' | 'Pending Approval';
  report_count: number;
  latest_report_id: number;
  latest_report_number: string;
  latest_pm_date: string;
  latest_pm_type: string;
  duration_minutes: number;
  pic_gi_1: string;
  finding_count: number;
  replacement_count: number;
  whatsapp_text: string;
}

export interface PmAreaCoverageRow {
  area: string;
  total_fleet: number;
  approved_units: number;
  pending_units: number;
  remaining_units: number;
}

export interface PmVendorCoverageRow {
  vendor_group: string;
  total_fleet: number;
  approved_units: number;
  pending_units: number;
  remaining_units: number;
  total_reports: number;
  avg_duration: number | null;
  findings: number;
}

export interface PmUnitMonthCheckItem {
  id: number;
  report_number: string;
  pm_date: string;
  pm_type: string;
  approval_status: PmApprovalStatus;
  pic_gi_1: string;
  duration_minutes: number;
}

export interface PmDashboardSummary {
  monthMeta: {
    month: string;
    currentMonth: string;
    isCurrentMonth: boolean;
    daysInMonth: number;
    daysElapsed: number;
    daysRemaining: number;
    recommendedDailyPace: number;
  };
  availableMonths: PmMonthArchiveOption[];
  kpis: {
    totalReports: number;
    approvedReports: number;
    pendingApprovalCount: number;
    rejectedReports: number;
    escalatorReports: number;
    elevatorReports: number;
    uniqueUnitsCovered: number;
    approvedUnitsCount: number;
    pendingOnlyUnitsCount: number;
    remainingUnitsCount: number;
    duplicateUnitsCount: number;
    approvedEscUnits: number;
    approvedElvUnits: number;
    remainingEscUnits: number;
    remainingElvUnits: number;
    totalFleetUnits: number;
    coveragePct: number;
    approvedCoveragePct: number;
    avgDurationMinutes: number | null;
    totalDurationMinutes: number;
    reportsWithFindings: number;
    totalFindingsCount: number;
    reportsWithParts: number;
    totalPartsItems: number;
    outstandingCount: number;
  };
  unitTracker: {
    remainingUnits: PmRemainingUnitItem[];
    completedUnits: PmCompletedUnitItem[];
  };
  areaCoverage: PmAreaCoverageRow[];
  vendorCoverage: PmVendorCoverageRow[];
  dailyTrend: Array<{
    date: string;
    total: number;
    escalator: number;
    elevator: number;
  }>;
  pmTypeDistribution: Array<{
    pm_type: string;
    unit_type: 'Eskalator' | 'Elevator';
    count: number;
  }>;
  areaDistribution: Array<{
    area: string;
    total: number;
    escalator: number;
    elevator: number;
  }>;
  vendorSummary: Array<{
    vendor_group: string;
    total: number;
    escalator: number;
    elevator: number;
    avg_duration: number | null;
    findings: number;
  }>;
  topFindings: Array<{
    component_name: string;
    issue_condition: string;
    count: number;
  }>;
  outstandingWatchlist: Array<{
    id: number;
    report_number: string;
    pm_date: string;
    unit_name: string;
    unit_type: 'Eskalator' | 'Elevator';
    vendor_name: string;
    area: string | null;
    pm_type: string;
    outstanding: string;
    approval_status: PmApprovalStatus;
  }>;
  recentReports: PmReport[];
}
