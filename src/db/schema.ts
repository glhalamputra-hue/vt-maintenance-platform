import { pgTable, serial, text, integer, uniqueIndex, primaryKey } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 1. Users Table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(), // Firebase Auth UID
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(), // 'Admin' | 'Coordinator' | 'Teknisi' | 'Vendor'
  isActive: integer('is_active').notNull().default(1),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 2. Vendors Table
export const vendors = pgTable('vendors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  unitType: text('unit_type').notNull(), // 'Elevator' | 'Eskalator'
  isActive: integer('is_active').notNull().default(1),
});

// 3. Units Table
export const units = pgTable('units', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  vendorId: integer('vendor_id').notNull().references(() => vendors.id),
  unitType: text('unit_type').notNull(), // 'Elevator' | 'Eskalator'
  area: text('area'),
  isActive: integer('is_active').notNull().default(1),
});

// 4. Problem Types Table
export const problemTypes = pgTable('problem_types', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
  isActive: integer('is_active').notNull().default(1),
});

// 5. Breakdown Types Table
export const breakdownTypes = pgTable('breakdown_types', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  isActive: integer('is_active').notNull().default(1),
});

// 6. Problem Details Table
export const problemDetails = pgTable('problem_details', {
  id: serial('id').primaryKey(),
  problemTypeId: integer('problem_type_id').notNull().references(() => problemTypes.id),
  breakdownTypeId: integer('breakdown_type_id').references(() => breakdownTypes.id),
  name: text('name').notNull(),
  unitType: text('unit_type').notNull().default('Elevator'), // 'Elevator' | 'Eskalator'
  applicableVendor: text('applicable_vendor'),
  vendorId: integer('vendor_id').references(() => vendors.id),
  isActive: integer('is_active').notNull().default(1),
});

// 7. Error Codes Table
export const errorCodes = pgTable('error_codes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description'),
  isActive: integer('is_active').notNull().default(1),
});

// 8. Components Table
export const components = pgTable('components', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  unitType: text('unit_type').notNull().default('Eskalator'), // 'Elevator' | 'Eskalator'
  sortOrder: integer('sort_order').notNull().default(100),
  isActive: integer('is_active').notNull().default(1),
});

// 9. Tickets Table
export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull().unique(),
  problemDate: text('problem_date').notNull(),
  problemTime: text('problem_time').notNull(),
  unitType: text('unit_type').notNull(),
  vendorId: integer('vendor_id').notNull().references(() => vendors.id),
  unitId: integer('unit_id').notNull().references(() => units.id),
  problemTypeId: integer('problem_type_id').notNull().references(() => problemTypes.id),
  breakdownTypeId: integer('breakdown_type_id').references(() => breakdownTypes.id),
  problemDetailText: text('problem_detail_text').notNull(),
  additionalFinding: text('additional_finding'),
  findingCategory: text('finding_category'),
  isEntrapment: integer('is_entrapment').default(0),
  entrapmentPassengerCount: integer('entrapment_passenger_count'),
  entrapmentDuration: text('entrapment_duration'),
  isEscalatorShutdown: integer('is_escalator_shutdown'),
  lastPmDate: text('last_pm_date'),
  reporterName: text('reporter_name').notNull(),
  status: text('status').notNull().default('OPEN'),
  approvalStatus: text('approval_status').notNull().default('Pending Approval'),
  progress: text('progress'),
  errorCode: text('error_code'),
  component: text('component'),
  closedBy: text('closed_by'),
  closeDate: text('close_date'),
  closeTime: text('close_time'),
  approvedBy: text('approved_by'),
  approvedAt: text('approved_at'),
  coordinatorCategory: text('coordinator_category'),
  categorizedBy: text('categorized_by'),
  categorizedAt: text('categorized_at'),
  rejectionReason: text('rejection_reason'),
  rejectedBy: text('rejected_by'),
  rejectedAt: text('rejected_at'),
  createdByUserId: integer('created_by_user_id').notNull().references(() => users.id),
  closedByUserId: integer('closed_by_user_id').references(() => users.id),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  closedAt: text('closed_at'),
});

// 10. Ticket Problem Details Table
export const ticketProblemDetails = pgTable(
  'ticket_problem_details',
  {
    ticketId: integer('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
    detailText: text('detail_text').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.ticketId, table.detailText] }),
  })
);

// 11. Ticket Closure Histories Table
export const ticketClosureHistories = pgTable('ticket_closure_histories', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  progress: text('progress').notNull(),
  errorCode: text('error_code'),
  component: text('component'),
  closedBy: text('closed_by').notNull(),
  closeDate: text('close_date').notNull(),
  closeTime: text('close_time').notNull(),
  closedAt: text('closed_at').notNull(),
  reopenedAt: text('reopened_at'),
  reopenedBy: text('reopened_by'),
  reopenedReason: text('reopened_reason'),
});

// 12. Status Histories Table
export const statusHistories = pgTable('status_histories', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  fromStatus: text('from_status').notNull(),
  toStatus: text('to_status').notNull(),
  changedByName: text('changed_by_name').notNull(),
  changedByUserId: integer('changed_by_user_id').notNull().references(() => users.id),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

// 13. Audit Logs Table
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: text('details').notNull(),
  ipAddress: text('ip_address'),
  createdAt: text('created_at').notNull(),
});

// 14. App Settings Table
export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 15. Preventive Maintenance Reports Table
export const pmReports = pgTable('pm_reports', {
  id: serial('id').primaryKey(),
  reportNumber: text('report_number').notNull().unique(),
  pmDate: text('pm_date').notNull(),
  unitType: text('unit_type').notNull(), // 'Eskalator' | 'Elevator'
  vendorId: integer('vendor_id').notNull().references(() => vendors.id),
  unitId: integer('unit_id').notNull().references(() => units.id),
  area: text('area'),
  pmType: text('pm_type').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  isOvernight: integer('is_overnight').notNull().default(0),
  picGi1: text('pic_gi_1').notNull(),
  picGi2: text('pic_gi_2'),
  vendorTechnicians: text('vendor_technicians').notNull().default('[]'),
  checklistItems: text('checklist_items').notNull().default('[]'),
  findingStatus: text('finding_status').notNull().default('none'),
  outstanding: text('outstanding'),
  note: text('note'),
  whatsappText: text('whatsapp_text').notNull(),
  approvalStatus: text('approval_status').notNull().default('Pending Approval'),
  approvedBy: text('approved_by'),
  approvedAt: text('approved_at'),
  rejectionReason: text('rejection_reason'),
  rejectedBy: text('rejected_by'),
  rejectedAt: text('rejected_at'),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 16. Preventive Maintenance Activities Table
export const pmActivities = pgTable('pm_activities', {
  id: serial('id').primaryKey(),
  pmReportId: integer('pm_report_id').notNull().references(() => pmReports.id, { onDelete: 'cascade' }),
  componentName: text('component_name').notNull(),
  locations: text('locations').notNull().default('[]'),
  activities: text('activities').notNull().default('[]'),
  isReplacement: integer('is_replacement').notNull().default(0),
  quantity: text('quantity'),
  uom: text('uom').default('pcs'),
});

// 17. Preventive Maintenance Findings Table
export const pmFindings = pgTable('pm_findings', {
  id: serial('id').primaryKey(),
  pmReportId: integer('pm_report_id').notNull().references(() => pmReports.id, { onDelete: 'cascade' }),
  componentName: text('component_name').notNull(),
  issueCondition: text('issue_condition').notNull(),
  location: text('location'),
});

// 17b. Preventive Maintenance Monthly Planned Schedules Table
export const pmSchedules = pgTable(
  'pm_schedules',
  {
    id: serial('id').primaryKey(),
    unitId: integer('unit_id').notNull().references(() => units.id, { onDelete: 'cascade' }),
    vendorId: integer('vendor_id').notNull().references(() => vendors.id),
    unitType: text('unit_type').notNull(), // 'Eskalator' | 'Elevator'
    periodYear: integer('period_year').notNull(),
    periodMonth: integer('period_month').notNull(), // 1..12
    plannedDate: text('planned_date').notNull(), // YYYY-MM-DD
    pmType: text('pm_type'),
    isExcluded: integer('is_excluded').notNull().default(0),
    exclusionReason: text('exclusion_reason'),
    notes: text('notes'),
    createdBy: text('created_by').notNull(),
    updatedBy: text('updated_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    unitPeriodUnique: uniqueIndex('pm_schedules_unit_period_idx').on(
      table.unitId,
      table.periodYear,
      table.periodMonth
    ),
  })
);

// 18. Part Replacements Table
export const partReplacements = pgTable('part_replacements', {
  id: serial('id').primaryKey(),
  reportNumber: text('report_number').notNull().unique(),
  replacementDate: text('replacement_date').notNull(),
  unitType: text('unit_type').notNull(), // 'Elevator' | 'Eskalator'
  vendorId: integer('vendor_id').notNull().references(() => vendors.id),
  unitId: integer('unit_id').notNull().references(() => units.id),
  sourceCategory: text('source_category').notNull().default('Preventive Maintenance'),
  sourceTicketId: integer('source_ticket_id').unique().references(() => tickets.id, { onDelete: 'cascade' }),
  sourcePmId: integer('source_pm_id').unique().references(() => pmReports.id, { onDelete: 'cascade' }),
  technicianName: text('technician_name').notNull(),
  workNotes: text('work_notes'),
  approvalStatus: text('approval_status').notNull().default('Pending Approval'),
  approvedBy: text('approved_by'),
  approvedAt: text('approved_at'),
  rejectionReason: text('rejection_reason'),
  rejectedBy: text('rejected_by'),
  rejectedAt: text('rejected_at'),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 19. Part Replacement Items Table
export const partReplacementItems = pgTable('part_replacement_items', {
  id: serial('id').primaryKey(),
  replacementId: integer('replacement_id').notNull().references(() => partReplacements.id, { onDelete: 'cascade' }),
  componentName: text('component_name').notNull(),
  quantity: integer('quantity').notNull().default(1),
  unit: text('unit').notNull().default('PCS'),
});

// 20. Vendor Contract Scopes Table
export const vendorContractScopes = pgTable('vendor_contract_scopes', {
  id: serial('id').primaryKey(),
  scopeCode: text('scope_code').notNull().unique(), // 'apex-elevator' | 'vertex-elevator' | 'kinetix-elevator' | 'kinetix-escalator'
  vendorName: text('vendor_name').notNull(),
  vendorKey: text('vendor_key').notNull(), // 'APEX' | 'VERTEX' | 'KINETIX'
  equipmentType: text('equipment_type').notNull(), // 'Elevator' | 'Eskalator'
  scopeLabel: text('scope_label').notNull(),
  contractUnitCount: integer('contract_unit_count').notNull(),
  contractStartDate: text('contract_start_date').notNull(),
  contractEndDate: text('contract_end_date').notNull(),
  monthlyUnitRate: text('monthly_unit_rate'), // numeric string in IDR (nullable until configured)
  avgMonthlyUnitRate: text('avg_monthly_unit_rate'),
  totalContractValue: text('total_contract_value'),
  operatingHoursPerDay: text('operating_hours_per_day'), // verified contractual operating hours/day
  operatingHoursVerified: integer('operating_hours_verified').notNull().default(0),
  contractVersion: text('contract_version').notNull().default('v1.0'),
  effectiveDate: text('effective_date').notNull(),
  notes: text('notes'),
  updatedBy: text('updated_by'),
  updatedAt: text('updated_at').notNull(),
});

// 21. Vendor KPI Rules Master Table (16 Generic Portfolio SLA KPIs)
export const vendorKpiRules = pgTable('vendor_kpi_rules', {
  id: serial('id').primaryKey(),
  kpiCode: text('kpi_code').notNull().unique(), // APX-01 .. KNX-E04
  scopeCode: text('scope_code').notNull(),
  vendorKey: text('vendor_key').notNull(),
  equipmentType: text('equipment_type').notNull(),
  kpiName: text('kpi_name').notNull(),
  kpiCategory: text('kpi_category').notNull(), // 5 normalized categories
  contractualDescription: text('contractual_description').notNull(),
  methodology: text('methodology').notNull(),
  evaluationFrequency: text('evaluation_frequency').notNull(), // 'Monthly' | 'Quarterly' | 'Semiannual' | 'Yearly' | 'Unverified'
  penaltyEvaluationFrequency: text('penalty_evaluation_frequency').notNull(),
  targetType: text('target_type').notNull(), // 'maximum' | 'minimum' | 'zero_tolerance' | 'schedule'
  targetValue: text('target_value'), // numeric string or null if unverified
  targetDisplay: text('target_display').notNull(),
  targetUnit: text('target_unit').notNull(),
  toleranceText: text('tolerance_text'),
  toleranceDays: integer('tolerance_days'),
  applicableUnitCount: integer('applicable_unit_count'),
  calculationMethod: text('calculation_method').notNull(),
  dataSource: text('data_source').notNull(),
  contractualExclusions: text('contractual_exclusions'),
  penaltyRuleType: text('penalty_rule_type').notNull(),
  penaltyFormulaText: text('penalty_formula_text').notNull(),
  penaltyMultiplier: text('penalty_multiplier'),
  contractReference: text('contract_reference'),
  verificationStatus: text('verification_status').notNull().default('verified'), // 'verified' | 'unverified'
  verificationNote: text('verification_note'),
  effectiveDate: text('effective_date').notNull(),
  sortOrder: integer('sort_order').notNull().default(100),
  updatedBy: text('updated_by'),
  updatedAt: text('updated_at').notNull(),
});

// 22. Vendor KPI Supplemental Records Table (CPSI, PJK3, Cleaning, Brush, Reports, Response Time, PM Schedules, etc.)
export const vendorKpiRecords = pgTable('vendor_kpi_records', {
  id: serial('id').primaryKey(),
  scopeCode: text('scope_code').notNull(),
  kpiCode: text('kpi_code').notNull(),
  periodYear: integer('period_year').notNull(),
  periodMonth: integer('period_month'), // 1..12 (null for annual-only records if not tied to a month)
  periodQuarter: integer('period_quarter'), // 1..4
  periodHalf: integer('period_half'), // 1..2
  unitCode: text('unit_code'),
  recordType: text('record_type').notNull(), // 'metric' | 'schedule' | 'submission' | 'certificate' | 'audit' | 'incident'
  actualValue: text('actual_value'), // numeric string (e.g. count, minutes, units cleaned)
  targetCount: integer('target_count'),
  plannedDate: text('planned_date'),
  actualDate: text('actual_date'),
  expiryDate: text('expiry_date'),
  applicationDate: text('application_date'),
  workingHoursSegment: text('working_hours_segment'), // 'working' | 'non_working' | null
  hasHardCopy: integer('has_hard_copy'),
  hasSoftCopy: integer('has_soft_copy'),
  isExcluded: integer('is_excluded').notNull().default(0),
  exclusionReason: text('exclusion_reason'),
  statusOverride: text('status_override'), // optional e.g. 'Compliant' | 'Breached' | 'In Progress'
  notes: text('notes'),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 23. Vendor Penalty Verification Records Table
export const vendorPenaltyRecords = pgTable('vendor_penalty_records', {
  id: serial('id').primaryKey(),
  scopeCode: text('scope_code').notNull(),
  kpiCode: text('kpi_code').notNull(),
  evaluationPeriodKey: text('evaluation_period_key').notNull(), // e.g. '2026-06' | '2026-Q2' | '2026-H1' | '2026-Y'
  status: text('status').notNull().default('estimated'), // 'estimated' | 'verified' | 'applied' | 'waived'
  estimatedAmount: text('estimated_amount'), // IDR numeric string
  verifiedAmount: text('verified_amount'),
  appliedAmount: text('applied_amount'),
  notes: text('notes'),
  verifiedBy: text('verified_by'),
  verifiedAt: text('verified_at'),
  appliedBy: text('applied_by'),
  appliedAt: text('applied_at'),
  updatedAt: text('updated_at').notNull(),
});

// 24. Vendor Corrective Action Register Table
export const vendorCorrectiveActions = pgTable('vendor_corrective_actions', {
  id: serial('id').primaryKey(),
  scopeCode: text('scope_code').notNull(),
  vendorName: text('vendor_name').notNull(),
  kpiCode: text('kpi_code').notNull(),
  kpiName: text('kpi_name').notNull(),
  unitCode: text('unit_code'),
  incidentDate: text('incident_date').notNull(),
  sourceTicketId: integer('source_ticket_id').references(() => tickets.id, { onDelete: 'set null' }),
  sourceTicketNumber: text('source_ticket_number'),
  rootCause: text('root_cause').notNull(),
  correctiveAction: text('corrective_action').notNull(),
  pic: text('pic').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('Open'), // 'Open' | 'In Progress' | 'Overdue' | 'Closed'
  closedAt: text('closed_at'),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  createdTickets: many(tickets, { relationName: 'createdTickets' }),
  closedTickets: many(tickets, { relationName: 'closedTickets' }),
}));

export const vendorsRelations = relations(vendors, ({ many }) => ({
  units: many(units),
  tickets: many(tickets),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  vendor: one(vendors, {
    fields: [units.vendorId],
    references: [vendors.id],
  }),
  tickets: many(tickets),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  vendor: one(vendors, {
    fields: [tickets.vendorId],
    references: [vendors.id],
  }),
  unit: one(units, {
    fields: [tickets.unitId],
    references: [units.id],
  }),
  problemType: one(problemTypes, {
    fields: [tickets.problemTypeId],
    references: [problemTypes.id],
  }),
  breakdownType: one(breakdownTypes, {
    fields: [tickets.breakdownTypeId],
    references: [breakdownTypes.id],
  }),
  creator: one(users, {
    fields: [tickets.createdByUserId],
    references: [users.id],
    relationName: 'createdTickets',
  }),
  closer: one(users, {
    fields: [tickets.closedByUserId],
    references: [users.id],
    relationName: 'closedTickets',
  }),
  problemDetails: many(ticketProblemDetails),
  closureHistories: many(ticketClosureHistories),
  statusHistories: many(statusHistories),
}));

export const partReplacementsRelations = relations(partReplacements, ({ one, many }) => ({
  vendor: one(vendors, {
    fields: [partReplacements.vendorId],
    references: [vendors.id],
  }),
  unit: one(units, {
    fields: [partReplacements.unitId],
    references: [units.id],
  }),
  sourceTicket: one(tickets, {
    fields: [partReplacements.sourceTicketId],
    references: [tickets.id],
  }),
  sourcePm: one(pmReports, {
    fields: [partReplacements.sourcePmId],
    references: [pmReports.id],
  }),
  creator: one(users, {
    fields: [partReplacements.createdByUserId],
    references: [users.id],
  }),
  items: many(partReplacementItems),
}));

export const partReplacementItemsRelations = relations(partReplacementItems, ({ one }) => ({
  replacement: one(partReplacements, {
    fields: [partReplacementItems.replacementId],
    references: [partReplacements.id],
  }),
}));

export const pmReportsRelations = relations(pmReports, ({ one, many }) => ({
  vendor: one(vendors, {
    fields: [pmReports.vendorId],
    references: [vendors.id],
  }),
  unit: one(units, {
    fields: [pmReports.unitId],
    references: [units.id],
  }),
  creator: one(users, {
    fields: [pmReports.createdByUserId],
    references: [users.id],
  }),
  activities: many(pmActivities),
  findings: many(pmFindings),
}));

export const pmActivitiesRelations = relations(pmActivities, ({ one }) => ({
  report: one(pmReports, {
    fields: [pmActivities.pmReportId],
    references: [pmReports.id],
  }),
}));

export const pmFindingsRelations = relations(pmFindings, ({ one }) => ({
  report: one(pmReports, {
    fields: [pmFindings.pmReportId],
    references: [pmReports.id],
  }),
}));
