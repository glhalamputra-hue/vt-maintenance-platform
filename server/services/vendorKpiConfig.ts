import { execute, queryOne } from '../db.js';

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

export const NORMALIZED_KPI_CATEGORIES: NormalizedKpiCategory[] = [
  'Maintenance & Service Compliance',
  'Responsiveness',
  'Reliability & Availability',
  'Safety & User Impact',
  'Reporting & Governance'
];

export interface DefaultScopeSeed {
  scopeCode: VendorScopeCode;
  vendorName: string;
  vendorKey: 'APEX' | 'VERTEX' | 'KINETIX';
  equipmentType: 'Elevator' | 'Eskalator';
  scopeLabel: string;
  contractUnitCount: number;
  contractStartDate: string;
  contractEndDate: string;
  monthlyUnitRate: string | null;
  avgMonthlyUnitRate: string | null;
  totalContractValue: string | null;
  operatingHoursPerDay: string | null;
  operatingHoursVerified: number;
  contractVersion: string;
  effectiveDate: string;
  notes: string;
}

export interface DefaultKpiRuleSeed {
  kpiCode: string;
  scopeCode: VendorScopeCode;
  vendorKey: 'APEX' | 'VERTEX' | 'KINETIX';
  equipmentType: 'Elevator' | 'Eskalator';
  kpiName: string;
  kpiCategory: NormalizedKpiCategory;
  contractualDescription: string;
  methodology: string;
  evaluationFrequency: 'Monthly' | 'Quarterly' | 'Semiannual' | 'Yearly' | 'Unverified';
  penaltyEvaluationFrequency: 'Monthly' | 'Quarterly' | 'Semiannual' | 'Yearly' | 'Unverified';
  targetType: 'maximum' | 'minimum' | 'zero_tolerance' | 'schedule';
  targetValue: string | null;
  targetDisplay: string;
  targetUnit: string;
  toleranceText: string | null;
  toleranceDays: number | null;
  applicableUnitCount: number | null;
  calculationMethod: string;
  dataSource: string;
  contractualExclusions: string;
  penaltyRuleType: string;
  penaltyFormulaText: string;
  penaltyMultiplier: string | null;
  contractReference: string;
  verificationStatus: 'verified' | 'unverified';
  verificationNote: string | null;
  sortOrder: number;
}

export const DEFAULT_CONTRACT_SCOPES: DefaultScopeSeed[] = [
  {
    scopeCode: 'apex-elevator',
    vendorName: 'ApexLift',
    vendorKey: 'APEX',
    equipmentType: 'Elevator',
    scopeLabel: 'ApexLift — Elevator (North Wing)',
    contractUnitCount: 10,
    contractStartDate: '2026-01-01',
    contractEndDate: '2026-12-31',
    monthlyUnitRate: '4500000',
    avgMonthlyUnitRate: '4500000',
    totalContractValue: '540000000',
    operatingHoursPerDay: '14',
    operatingHoursVerified: 1,
    contractVersion: 'SLA-2026-DEMO',
    effectiveDate: '2026-01-01',
    notes: 'Demo SLA scope covering 10 passenger & service elevators in North Wing (fictional portfolio values).'
  },
  {
    scopeCode: 'vertex-elevator',
    vendorName: 'Vertex',
    vendorKey: 'VERTEX',
    equipmentType: 'Elevator',
    scopeLabel: 'Vertex — Elevator (South Wing)',
    contractUnitCount: 10,
    contractStartDate: '2026-01-01',
    contractEndDate: '2026-12-31',
    monthlyUnitRate: '4250000',
    avgMonthlyUnitRate: '4250000',
    totalContractValue: '510000000',
    operatingHoursPerDay: '14',
    operatingHoursVerified: 1,
    contractVersion: 'SLA-2026-DEMO',
    effectiveDate: '2026-01-01',
    notes: 'Demo SLA scope covering 10 passenger elevators in South Wing (fictional portfolio values).'
  },
  {
    scopeCode: 'kinetix-elevator',
    vendorName: 'Kinetix Lift',
    vendorKey: 'KINETIX',
    equipmentType: 'Elevator',
    scopeLabel: 'Kinetix Lift — Elevator (Central Atrium)',
    contractUnitCount: 8,
    contractStartDate: '2026-01-01',
    contractEndDate: '2026-12-31',
    monthlyUnitRate: '4800000',
    avgMonthlyUnitRate: '4800000',
    totalContractValue: '460800000',
    operatingHoursPerDay: '14',
    operatingHoursVerified: 1,
    contractVersion: 'SLA-2026-DEMO',
    effectiveDate: '2026-01-01',
    notes: 'Demo SLA scope covering 8 panoramic and VIP elevators in Central Atrium (fictional portfolio values).'
  },
  {
    scopeCode: 'kinetix-escalator',
    vendorName: 'Kinetix Esc',
    vendorKey: 'KINETIX',
    equipmentType: 'Eskalator',
    scopeLabel: 'Kinetix Esc — Escalator (All Wings)',
    contractUnitCount: 32,
    contractStartDate: '2026-01-01',
    contractEndDate: '2026-12-31',
    monthlyUnitRate: '2800000',
    avgMonthlyUnitRate: '2800000',
    totalContractValue: '1075200000',
    operatingHoursPerDay: '14',
    operatingHoursVerified: 1,
    contractVersion: 'SLA-2026-DEMO',
    effectiveDate: '2026-01-01',
    notes: 'Demo SLA scope covering 32 escalators across North Wing, South Wing, and Central Atrium (fictional portfolio values).'
  }
];

export const DEFAULT_KPI_RULES: DefaultKpiRuleSeed[] = [
  // =========================================================================
  // A. APEXLIFT — ELEVATOR (4 Generic Industry KPIs)
  // =========================================================================
  {
    kpiCode: 'APX-01',
    scopeCode: 'apex-elevator',
    vendorKey: 'APEX',
    equipmentType: 'Elevator',
    kpiName: 'PM Schedule Compliance',
    kpiCategory: 'Maintenance & Service Compliance',
    contractualDescription: 'Scheduled monthly preventive maintenance visits for ApexLift elevators must be completed on time within a 7-day grace window.',
    methodology: 'Compare planned PM schedule dates against completed PM report dates.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'schedule',
    targetValue: '100',
    targetDisplay: '100% (±7d window)',
    targetUnit: '%',
    toleranceText: '7 calendar days schedule grace window',
    toleranceDays: 7,
    applicableUnitCount: 10,
    calculationMethod: '(Completed PM within grace window / Planned PM) × 100%',
    dataSource: 'PM Schedule & PM Reports',
    contractualExclusions: 'Approved reschedules requested by building management.',
    penaltyRuleType: 'per_missed_unit',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit maintenance fee per overdue unit.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §3.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 10
  },
  {
    kpiCode: 'APX-02',
    scopeCode: 'apex-elevator',
    vendorKey: 'APEX',
    equipmentType: 'Elevator',
    kpiName: 'On-Site Response Time',
    kpiCategory: 'Responsiveness',
    contractualDescription: 'Standby technician must arrive on site within 30 minutes of emergency call dispatch.',
    methodology: 'Measure elapsed minutes between call center dispatch log and technician arrival confirmation.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '30',
    targetDisplay: '≤ 30 min',
    targetUnit: 'min',
    toleranceText: 'Standard mall operating hours',
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Max recorded response time across monthly dispatches',
    dataSource: 'Vendor KPI Supplemental Log',
    contractualExclusions: 'Force majeure or external utility outage.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 2% of monthly unit fee per delayed response.',
    penaltyMultiplier: '0.02',
    contractReference: 'Demo SLA §3.2',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 20
  },
  {
    kpiCode: 'APX-03',
    scopeCode: 'apex-elevator',
    vendorKey: 'APEX',
    equipmentType: 'Elevator',
    kpiName: 'Monthly Breakdown Allowance',
    kpiCategory: 'Reliability & Availability',
    contractualDescription: 'Confirmed equipment breakdowns across ApexLift elevators must not exceed 2 incidents per month.',
    methodology: 'Count approved Call Center tickets categorized as Breakdown in the evaluation month.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '2',
    targetDisplay: '≤ 2 / month',
    targetUnit: 'incidents',
    toleranceText: null,
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Count(Approved Breakdown tickets in month)',
    dataSource: 'Call Center Tickets (Breakdown)',
    contractualExclusions: 'External power interruption or passenger misuse.',
    penaltyRuleType: 'per_excess_incident',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per breakdown above threshold.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §4.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 30
  },
  {
    kpiCode: 'APX-04',
    scopeCode: 'apex-elevator',
    vendorKey: 'APEX',
    equipmentType: 'Elevator',
    kpiName: 'Passenger Evacuation SLA',
    kpiCategory: 'Safety & User Impact',
    contractualDescription: 'Any passenger entrapment event must be safely evacuated within 30 minutes.',
    methodology: 'Evaluate entrapment duration recorded on approved elevator entrapment tickets.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'zero_tolerance',
    targetValue: '30',
    targetDisplay: '≤ 30 min (Zero Breach)',
    targetUnit: 'min',
    toleranceText: 'Zero tolerance above 30 min evacuation duration',
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Count(Entrapment tickets with duration > 30 min)',
    dataSource: 'Call Center Tickets (Entrapment)',
    contractualExclusions: 'None — passenger safety priority.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 10% of monthly unit fee per evacuation SLA breach.',
    penaltyMultiplier: '0.10',
    contractReference: 'Demo SLA §5.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 40
  },

  // =========================================================================
  // B. VERTEX — ELEVATOR (4 Generic Industry KPIs)
  // =========================================================================
  {
    kpiCode: 'VTX-01',
    scopeCode: 'vertex-elevator',
    vendorKey: 'VERTEX',
    equipmentType: 'Elevator',
    kpiName: 'PM Schedule Compliance',
    kpiCategory: 'Maintenance & Service Compliance',
    contractualDescription: 'Scheduled monthly preventive maintenance visits for Vertex elevators must be completed on time within a 7-day window.',
    methodology: 'Compare planned PM schedule dates against actual completion dates.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'schedule',
    targetValue: '100',
    targetDisplay: '100% (±7d window)',
    targetUnit: '%',
    toleranceText: '7 calendar days grace window',
    toleranceDays: 7,
    applicableUnitCount: 10,
    calculationMethod: '(Completed PM within grace window / Planned PM) × 100%',
    dataSource: 'PM Schedule & PM Reports',
    contractualExclusions: 'Management-approved schedule deferrals.',
    penaltyRuleType: 'per_missed_unit',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per missed PM.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §3.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 50
  },
  {
    kpiCode: 'VTX-02',
    scopeCode: 'vertex-elevator',
    vendorKey: 'VERTEX',
    equipmentType: 'Elevator',
    kpiName: 'On-Site Response Time',
    kpiCategory: 'Responsiveness',
    contractualDescription: 'Technician arrival within 30 minutes of emergency call logging during mall operating hours.',
    methodology: 'Review logged dispatch response times for Vertex elevator incidents.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '30',
    targetDisplay: '≤ 30 min',
    targetUnit: 'min',
    toleranceText: 'Standard mall operating hours',
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Max recorded response time across monthly dispatches',
    dataSource: 'Vendor KPI Supplemental Log',
    contractualExclusions: 'External utility outages.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 2% of monthly unit fee per delayed response.',
    penaltyMultiplier: '0.02',
    contractReference: 'Demo SLA §3.2',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 60
  },
  {
    kpiCode: 'VTX-03',
    scopeCode: 'vertex-elevator',
    vendorKey: 'VERTEX',
    equipmentType: 'Elevator',
    kpiName: 'Monthly Breakdown Allowance',
    kpiCategory: 'Reliability & Availability',
    contractualDescription: 'Confirmed equipment breakdowns across Vertex elevators must not exceed 2 incidents per month.',
    methodology: 'Count approved Call Center tickets categorized as Breakdown.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '2',
    targetDisplay: '≤ 2 / month',
    targetUnit: 'incidents',
    toleranceText: null,
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Count(Approved Breakdown tickets in month)',
    dataSource: 'Call Center Tickets (Breakdown)',
    contractualExclusions: 'External power events or vandalism.',
    penaltyRuleType: 'per_excess_incident',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per excess breakdown.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §4.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 70
  },
  {
    kpiCode: 'VTX-04',
    scopeCode: 'vertex-elevator',
    vendorKey: 'VERTEX',
    equipmentType: 'Elevator',
    kpiName: 'Passenger Evacuation SLA',
    kpiCategory: 'Safety & User Impact',
    contractualDescription: 'Passenger entrapments in Vertex elevators must be safely resolved within 30 minutes.',
    methodology: 'Evaluate entrapment duration across approved entrapment reports.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'zero_tolerance',
    targetValue: '30',
    targetDisplay: '≤ 30 min (Zero Breach)',
    targetUnit: 'min',
    toleranceText: 'Zero tolerance above 30 min',
    toleranceDays: null,
    applicableUnitCount: 10,
    calculationMethod: 'Count(Entrapment tickets with duration > 30 min)',
    dataSource: 'Call Center Tickets (Entrapment)',
    contractualExclusions: 'None — passenger safety priority.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 10% of monthly unit fee per evacuation breach.',
    penaltyMultiplier: '0.10',
    contractReference: 'Demo SLA §5.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 80
  },

  // =========================================================================
  // C. KINETIX LIFT — ELEVATOR (4 Generic Industry KPIs)
  // =========================================================================
  {
    kpiCode: 'KNX-L01',
    scopeCode: 'kinetix-elevator',
    vendorKey: 'KINETIX',
    equipmentType: 'Elevator',
    kpiName: 'PM Schedule Compliance',
    kpiCategory: 'Maintenance & Service Compliance',
    contractualDescription: 'All scheduled monthly preventive maintenance visits for Central Atrium elevators must complete within ±7 days.',
    methodology: 'Compare planned monthly schedule dates against completed PM reports.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'schedule',
    targetValue: '100',
    targetDisplay: '100% (±7d window)',
    targetUnit: '%',
    toleranceText: '7 calendar days tolerance',
    toleranceDays: 7,
    applicableUnitCount: 8,
    calculationMethod: '(Completed PM within window / Planned PM) × 100%',
    dataSource: 'PM Schedule & PM Reports',
    contractualExclusions: 'Approved facility reschedules.',
    penaltyRuleType: 'per_missed_unit',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per overdue unit.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §3.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 90
  },
  {
    kpiCode: 'KNX-L02',
    scopeCode: 'kinetix-elevator',
    vendorKey: 'KINETIX',
    equipmentType: 'Elevator',
    kpiName: 'Repeat Breakdown Prevention (14d)',
    kpiCategory: 'Reliability & Availability',
    contractualDescription: 'No elevator unit should experience a recurring breakdown within 14 calendar days of a prior breakdown.',
    methodology: 'Detect consecutive approved breakdown tickets on the same unit within 14 days.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'zero_tolerance',
    targetValue: '0',
    targetDisplay: '0 repeats (14d window)',
    targetUnit: 'incidents',
    toleranceText: '14-day stability window after repair',
    toleranceDays: 14,
    applicableUnitCount: 8,
    calculationMethod: 'Count(Same-unit breakdown pairs <= 14 days apart)',
    dataSource: 'Call Center Tickets (Breakdown)',
    contractualExclusions: 'External power or tenant misuse incidents.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per repeat failure.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §4.3',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 100
  },
  {
    kpiCode: 'KNX-L03',
    scopeCode: 'kinetix-elevator',
    vendorKey: 'KINETIX',
    equipmentType: 'Elevator',
    kpiName: 'Fleet Operational Availability',
    kpiCategory: 'Reliability & Availability',
    contractualDescription: 'Central Atrium elevators must maintain at least 99.0% operational availability during 14h daily operating hours.',
    methodology: 'Calculate (Scheduled Operating Hours - Confirmed Downtime Hours) / Scheduled Operating Hours.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'minimum',
    targetValue: '99.0',
    targetDisplay: '≥ 99.0%',
    targetUnit: '%',
    toleranceText: '14 operating hours/day baseline',
    toleranceDays: null,
    applicableUnitCount: 8,
    calculationMethod: '(Total Fleet Hours - Breakdown Downtime) / Total Fleet Hours × 100%',
    dataSource: 'Call Center Tickets (Downtime)',
    contractualExclusions: 'Planned overnight preventive maintenance.',
    penaltyRuleType: 'availability_shortfall',
    penaltyFormulaText: 'Demo SLA credit: 2% of monthly contract fee per 0.5% below 99.0%.',
    penaltyMultiplier: '0.02',
    contractReference: 'Demo SLA §4.4',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 110
  },
  {
    kpiCode: 'KNX-L04',
    scopeCode: 'kinetix-elevator',
    vendorKey: 'KINETIX',
    equipmentType: 'Elevator',
    kpiName: 'Passenger Evacuation SLA',
    kpiCategory: 'Safety & User Impact',
    contractualDescription: 'Passenger entrapments must be resolved safely within 30 minutes.',
    methodology: 'Inspect recorded evacuation durations across approved entrapment tickets.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'zero_tolerance',
    targetValue: '30',
    targetDisplay: '≤ 30 min (Zero Breach)',
    targetUnit: 'min',
    toleranceText: 'Zero tolerance above 30 min',
    toleranceDays: null,
    applicableUnitCount: 8,
    calculationMethod: 'Count(Entrapment tickets > 30 min)',
    dataSource: 'Call Center Tickets (Entrapment)',
    contractualExclusions: 'None — safety priority.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 10% of monthly unit fee per evacuation breach.',
    penaltyMultiplier: '0.10',
    contractReference: 'Demo SLA §5.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 120
  },

  // =========================================================================
  // D. KINETIX ESC — ESCALATOR (4 Generic Industry KPIs)
  // =========================================================================
  {
    kpiCode: 'KNX-E01',
    scopeCode: 'kinetix-escalator',
    vendorKey: 'KINETIX',
    equipmentType: 'Eskalator',
    kpiName: 'PM Schedule Compliance',
    kpiCategory: 'Maintenance & Service Compliance',
    contractualDescription: 'Scheduled monthly preventive maintenance for all 32 escalators must complete within ±5 calendar days.',
    methodology: 'Match planned PM schedule dates with completed PM reports.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'schedule',
    targetValue: '100',
    targetDisplay: '100% (±5d window)',
    targetUnit: '%',
    toleranceText: '±5 calendar days around planned date',
    toleranceDays: 5,
    applicableUnitCount: 32,
    calculationMethod: '(Completed PM within ±5d / Planned PM) × 100%',
    dataSource: 'PM Schedule & PM Reports',
    contractualExclusions: 'Approved mall event reschedules.',
    penaltyRuleType: 'per_missed_unit',
    penaltyFormulaText: 'Demo SLA credit: 3% of monthly unit fee per overdue escalator.',
    penaltyMultiplier: '0.03',
    contractReference: 'Demo SLA §3.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 130
  },
  {
    kpiCode: 'KNX-E02',
    scopeCode: 'kinetix-escalator',
    vendorKey: 'KINETIX',
    equipmentType: 'Eskalator',
    kpiName: 'On-Site Response Time',
    kpiCategory: 'Responsiveness',
    contractualDescription: 'Standby escalator technician must attend reported stops within 30 minutes.',
    methodology: 'Review monthly response times logged for escalator dispatches.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '30',
    targetDisplay: '≤ 30 min',
    targetUnit: 'min',
    toleranceText: 'During active retail operating hours',
    toleranceDays: null,
    applicableUnitCount: 32,
    calculationMethod: 'Max recorded response time across dispatches',
    dataSource: 'Vendor KPI Supplemental Log',
    contractualExclusions: 'External power interruptions.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 2% of monthly unit fee per late attendance.',
    penaltyMultiplier: '0.02',
    contractReference: 'Demo SLA §3.2',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 140
  },
  {
    kpiCode: 'KNX-E03',
    scopeCode: 'kinetix-escalator',
    vendorKey: 'KINETIX',
    equipmentType: 'Eskalator',
    kpiName: 'Monthly Breakdown Allowance',
    kpiCategory: 'Reliability & Availability',
    contractualDescription: 'Confirmed escalator equipment breakdowns must not exceed 4 incidents per month across the 32-unit fleet.',
    methodology: 'Count approved Call Center escalator tickets categorized as Breakdown.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'maximum',
    targetValue: '4',
    targetDisplay: '≤ 4 / month',
    targetUnit: 'incidents',
    toleranceText: null,
    toleranceDays: null,
    applicableUnitCount: 32,
    calculationMethod: 'Count(Approved Escalator Breakdown tickets in month)',
    dataSource: 'Call Center Tickets (Breakdown)',
    contractualExclusions: 'Foreign object entrapment by visitors or emergency stop misuse.',
    penaltyRuleType: 'per_excess_incident',
    penaltyFormulaText: 'Demo SLA credit: 4% of monthly unit fee per excess breakdown.',
    penaltyMultiplier: '0.04',
    contractReference: 'Demo SLA §4.1',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 150
  },
  {
    kpiCode: 'KNX-E04',
    scopeCode: 'kinetix-escalator',
    vendorKey: 'KINETIX',
    equipmentType: 'Eskalator',
    kpiName: 'Post-PM Reliability (10d Window)',
    kpiCategory: 'Maintenance & Service Compliance',
    contractualDescription: 'Escalators should not experience technical breakdowns within 10 days after completing preventive maintenance.',
    methodology: 'Check approved escalator breakdown tickets where days since last PM is 0–10 days.',
    evaluationFrequency: 'Monthly',
    penaltyEvaluationFrequency: 'Monthly',
    targetType: 'zero_tolerance',
    targetValue: '0',
    targetDisplay: '0 post-PM failures (10d)',
    targetUnit: 'incidents',
    toleranceText: '0–10 calendar days post-PM window',
    toleranceDays: 10,
    applicableUnitCount: 32,
    calculationMethod: 'Count(Escalator Breakdown tickets within 10d of last PM)',
    dataSource: 'Call Center Tickets & PM Reports',
    contractualExclusions: 'External object jams or visitor misuse.',
    penaltyRuleType: 'per_breach',
    penaltyFormulaText: 'Demo SLA credit: 5% of monthly unit fee per post-PM failure.',
    penaltyMultiplier: '0.05',
    contractReference: 'Demo SLA §4.5',
    verificationStatus: 'verified',
    verificationNote: null,
    sortOrder: 160
  }
];

let seededVendorKpiMaster = false;

export async function ensureVendorKpiMasterSeeded(): Promise<void> {
  const scopeCountRow = await queryOne<{ c: number | string }>(
    'SELECT COUNT(*) as c FROM vendor_contract_scopes;'
  );
  const ruleCountRow = await queryOne<{ c: number | string }>(
    'SELECT COUNT(*) as c FROM vendor_kpi_rules;'
  );

  if (
    seededVendorKpiMaster &&
    Number(scopeCountRow?.c || 0) >= DEFAULT_CONTRACT_SCOPES.length &&
    Number(ruleCountRow?.c || 0) >= DEFAULT_KPI_RULES.length
  ) {
    return;
  }

  const nowIso = new Date().toISOString();

  if (Number(scopeCountRow?.c || 0) < DEFAULT_CONTRACT_SCOPES.length) {
    for (const scope of DEFAULT_CONTRACT_SCOPES) {
      await execute(
        `INSERT INTO vendor_contract_scopes (
          scope_code, vendor_name, vendor_key, equipment_type, scope_label,
          contract_unit_count, contract_start_date, contract_end_date,
          monthly_unit_rate, avg_monthly_unit_rate, total_contract_value,
          operating_hours_per_day, operating_hours_verified,
          contract_version, effective_date, notes, updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'System', ?)
        ON CONFLICT (scope_code) DO NOTHING;`,
        [
          scope.scopeCode,
          scope.vendorName,
          scope.vendorKey,
          scope.equipmentType,
          scope.scopeLabel,
          scope.contractUnitCount,
          scope.contractStartDate,
          scope.contractEndDate,
          scope.monthlyUnitRate,
          scope.avgMonthlyUnitRate,
          scope.totalContractValue,
          scope.operatingHoursPerDay,
          scope.operatingHoursVerified,
          scope.contractVersion,
          scope.effectiveDate,
          scope.notes,
          nowIso
        ]
      );
    }
  }

  if (Number(ruleCountRow?.c || 0) < DEFAULT_KPI_RULES.length) {
    for (const r of DEFAULT_KPI_RULES) {
      await execute(
        `INSERT INTO vendor_kpi_rules (
          kpi_code, scope_code, vendor_key, equipment_type, kpi_name, kpi_category,
          contractual_description, methodology, evaluation_frequency, penalty_evaluation_frequency,
          target_type, target_value, target_display, target_unit, tolerance_text, tolerance_days,
          applicable_unit_count, calculation_method, data_source, contractual_exclusions,
          penalty_rule_type, penalty_formula_text, penalty_multiplier, contract_reference,
          verification_status, verification_note, effective_date, sort_order, updated_by, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, 'System', ?
        )
        ON CONFLICT (kpi_code) DO NOTHING;`,
        [
          r.kpiCode,
          r.scopeCode,
          r.vendorKey,
          r.equipmentType,
          r.kpiName,
          r.kpiCategory,
          r.contractualDescription,
          r.methodology,
          r.evaluationFrequency,
          r.penaltyEvaluationFrequency,
          r.targetType,
          r.targetValue,
          r.targetDisplay,
          r.targetUnit,
          r.toleranceText,
          r.toleranceDays,
          r.applicableUnitCount,
          r.calculationMethod,
          r.dataSource,
          r.contractualExclusions,
          r.penaltyRuleType,
          r.penaltyFormulaText,
          r.penaltyMultiplier,
          r.contractReference,
          r.verificationStatus,
          r.verificationNote,
          '2026-01-01',
          r.sortOrder,
          nowIso
        ]
      );
    }
  }

  seededVendorKpiMaster = true;
}
