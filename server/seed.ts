import initialData from './initialData.json';
import { execute, queryOne } from './db.js';
import { ensureVendorKpiMasterSeeded } from './services/vendorKpiConfig.js';

export async function seedDatabase(force: boolean = false, reset: boolean = false): Promise<void> {
  try {
    if (!force && !reset) {
      const ticketCount = await queryOne<{ count: number | string }>('SELECT count(*) as count FROM tickets;');
      if (ticketCount && Number(ticketCount.count) > 0) {
        return;
      }
    }

    if (reset) {
      const tablesToClear = [
        'vendor_corrective_actions',
        'vendor_penalty_records',
        'vendor_kpi_records',
        'vendor_kpi_rules',
        'vendor_contract_scopes',
        'part_replacement_items',
        'part_replacements',
        'pm_findings',
        'pm_activities',
        'pm_schedules',
        'pm_reports',
        'ticket_closure_histories',
        'ticket_problem_details',
        'status_histories',
        'tickets',
        'audit_logs',
        'app_settings',
        'problem_details',
        'components',
        'error_codes',
        'breakdown_types',
        'problem_types',
        'units',
        'vendors',
        'users'
      ];
      for (const tbl of tablesToClear) {
        await execute(`DELETE FROM ${tbl};`);
      }
    }

    const data = initialData as any;
    console.log('🌱 Seeding Grand Indonesia portfolio database (60 units, 80 tickets, PM, Parts, Vendor KPIs)...');

    // 1. Users
    if (Array.isArray(data.users)) {
      for (const u of data.users) {
        await execute(
          `INSERT INTO users (id, email, password_hash, name, role, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET
             email = EXCLUDED.email,
             password_hash = EXCLUDED.password_hash,
             name = EXCLUDED.name,
             role = EXCLUDED.role,
             is_active = EXCLUDED.is_active;`,
          [u.id, u.email, u.password_hash, u.name, u.role, u.is_active, u.created_at, u.updated_at]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM users));`);
    }

    // 2. Vendors
    if (Array.isArray(data.vendors)) {
      for (const v of data.vendors) {
        await execute(
          `INSERT INTO vendors (id, name, unit_type, is_active)
           VALUES (?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [v.id, v.name, v.unit_type, v.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('vendors', 'id'), (SELECT COALESCE(MAX(id), 1) FROM vendors));`);
    }

    // 3. Problem Types
    if (Array.isArray(data.problemTypes)) {
      for (const pt of data.problemTypes) {
        await execute(
          `INSERT INTO problem_types (id, name, description, is_active)
           VALUES (?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [pt.id, pt.name, pt.description, pt.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('problem_types', 'id'), (SELECT COALESCE(MAX(id), 1) FROM problem_types));`);
    }

    // 4. Breakdown Types
    if (Array.isArray(data.breakdownTypes)) {
      for (const bt of data.breakdownTypes) {
        await execute(
          `INSERT INTO breakdown_types (id, name, is_active)
           VALUES (?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [bt.id, bt.name, bt.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('breakdown_types', 'id'), (SELECT COALESCE(MAX(id), 1) FROM breakdown_types));`);
    }

    // 5. Units (60 fictional units across North Wing, South Wing, Central Atrium)
    if (Array.isArray(data.units)) {
      for (const un of data.units) {
        await execute(
          `INSERT INTO units (id, name, vendor_id, unit_type, area, is_active)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [un.id, un.name, un.vendor_id, un.unit_type, un.area, un.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('units', 'id'), (SELECT COALESCE(MAX(id), 1) FROM units));`);
    }

    // 6. Problem Details
    if (Array.isArray(data.problemDetails)) {
      for (const pd of data.problemDetails) {
        await execute(
          `INSERT INTO problem_details (id, problem_type_id, breakdown_type_id, name, unit_type, applicable_vendor, vendor_id, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [pd.id, pd.problem_type_id, pd.breakdown_type_id, pd.name, pd.unit_type, pd.applicable_vendor, pd.vendor_id, pd.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('problem_details', 'id'), (SELECT COALESCE(MAX(id), 1) FROM problem_details));`);
    }

    // 7. Error Codes
    if (Array.isArray(data.errorCodes)) {
      for (const ec of data.errorCodes) {
        await execute(
          `INSERT INTO error_codes (id, code, description, is_active)
           VALUES (?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [ec.id, ec.code, ec.description, ec.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('error_codes', 'id'), (SELECT COALESCE(MAX(id), 1) FROM error_codes));`);
    }

    // 8. Components
    if (Array.isArray(data.components)) {
      for (const cp of data.components) {
        await execute(
          `INSERT INTO components (id, name, unit_type, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [cp.id, cp.name, cp.unit_type || 'Eskalator', cp.sort_order, cp.is_active]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('components', 'id'), (SELECT COALESCE(MAX(id), 1) FROM components));`);
    }

    // 9. Tickets (80 dummy tickets)
    if (Array.isArray(data.tickets)) {
      for (const tk of data.tickets) {
        await execute(
          `INSERT INTO tickets (
            id, ticket_number, problem_date, problem_time, unit_type, vendor_id, unit_id,
            problem_type_id, breakdown_type_id, problem_detail_text, additional_finding,
            finding_category, is_entrapment, entrapment_passenger_count, entrapment_duration,
            is_escalator_shutdown, last_pm_date,
            reporter_name, status, approval_status, progress, error_code, component,
            closed_by, close_date, close_time, approved_by, approved_at,
            coordinator_category, categorized_by, categorized_at,
            rejection_reason, rejected_by, rejected_at,
            created_by_user_id, closed_by_user_id, created_at, updated_at, closed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING;`,
          [
            tk.id, tk.ticket_number, tk.problem_date, tk.problem_time, tk.unit_type, tk.vendor_id, tk.unit_id,
            tk.problem_type_id, tk.breakdown_type_id, tk.problem_detail_text, tk.additional_finding,
            tk.finding_category, tk.is_entrapment, tk.entrapment_passenger_count, tk.entrapment_duration,
            tk.is_escalator_shutdown ?? null, tk.last_pm_date ?? null,
            tk.reporter_name, tk.status, tk.approval_status, tk.progress, tk.error_code, tk.component,
            tk.closed_by, tk.close_date, tk.close_time, tk.approved_by, tk.approved_at,
            tk.coordinator_category ?? null, tk.categorized_by ?? null, tk.categorized_at ?? null,
            tk.rejection_reason, tk.rejected_by, tk.rejected_at,
            tk.created_by_user_id, tk.closed_by_user_id, tk.created_at, tk.updated_at, tk.closed_at
          ]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('tickets', 'id'), (SELECT COALESCE(MAX(id), 1) FROM tickets));`);
    }

    // 10. Ticket Problem Details
    if (Array.isArray(data.ticketProblemDetails)) {
      for (const tpd of data.ticketProblemDetails) {
        await execute(
          `INSERT INTO ticket_problem_details (ticket_id, detail_text)
           VALUES (?, ?)
           ON CONFLICT DO NOTHING;`,
          [tpd.ticket_id, tpd.detail_text]
        );
      }
    }

    // 11. Status Histories
    if (Array.isArray(data.statusHistories)) {
      for (const sh of data.statusHistories) {
        await execute(
          `INSERT INTO status_histories (id, ticket_id, from_status, to_status, changed_by_name, changed_by_user_id, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [sh.id, sh.ticket_id, sh.from_status, sh.to_status, sh.changed_by_name, sh.changed_by_user_id, sh.notes, sh.created_at]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('status_histories', 'id'), (SELECT COALESCE(MAX(id), 1) FROM status_histories));`);
    }

    // 12. Preventive Maintenance Reports, Activities, Findings & Schedules
    if (Array.isArray(data.pmReports)) {
      for (const pm of data.pmReports) {
        await execute(
          `INSERT INTO pm_reports (
            id, report_number, pm_date, unit_type, vendor_id, unit_id, area, pm_type,
            start_time, end_time, duration_minutes, is_overnight, pic_gi_1, pic_gi_2,
            vendor_technicians, checklist_items, finding_status, outstanding, note, whatsapp_text,
            approval_status, approved_by, approved_at, created_by_user_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING;`,
          [
            pm.id, pm.report_number, pm.pm_date, pm.unit_type, pm.vendor_id, pm.unit_id, pm.area, pm.pm_type,
            pm.start_time, pm.end_time, pm.duration_minutes, pm.is_overnight, pm.pic_gi_1, pm.pic_gi_2,
            pm.vendor_technicians, pm.checklist_items, pm.finding_status, pm.outstanding, pm.note, pm.whatsapp_text,
            pm.approval_status, pm.approved_by, pm.approved_at, pm.created_by_user_id, pm.created_at, pm.updated_at
          ]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('pm_reports', 'id'), (SELECT COALESCE(MAX(id), 1) FROM pm_reports));`);
    }

    if (Array.isArray(data.pmActivities)) {
      for (const act of data.pmActivities) {
        await execute(
          `INSERT INTO pm_activities (id, pm_report_id, component_name, locations, activities, is_replacement, quantity, uom)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [act.id, act.pm_report_id, act.component_name, act.locations, act.activities, act.is_replacement, act.quantity, act.uom]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('pm_activities', 'id'), (SELECT COALESCE(MAX(id), 1) FROM pm_activities));`);
    }

    if (Array.isArray(data.pmFindings)) {
      for (const f of data.pmFindings) {
        await execute(
          `INSERT INTO pm_findings (id, pm_report_id, component_name, issue_condition, location)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [f.id, f.pm_report_id, f.component_name, f.issue_condition, f.location]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('pm_findings', 'id'), (SELECT COALESCE(MAX(id), 1) FROM pm_findings));`);
    }

    if (Array.isArray(data.pmSchedules)) {
      for (const sc of data.pmSchedules) {
        await execute(
          `INSERT INTO pm_schedules (
            id, unit_id, vendor_id, unit_type, period_year, period_month, planned_date,
            pm_type, is_excluded, exclusion_reason, notes, created_by, updated_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (unit_id, period_year, period_month) DO NOTHING;`,
          [
            sc.id, sc.unit_id, sc.vendor_id, sc.unit_type, sc.period_year, sc.period_month, sc.planned_date,
            sc.pm_type, sc.is_excluded, sc.exclusion_reason, sc.notes, sc.created_by, sc.updated_by, sc.created_at, sc.updated_at
          ]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('pm_schedules', 'id'), (SELECT COALESCE(MAX(id), 1) FROM pm_schedules));`);
    }

    // 13. Standalone Part Replacements & Items
    if (Array.isArray(data.partReplacements)) {
      for (const pr of data.partReplacements) {
        await execute(
          `INSERT INTO part_replacements (
            id, report_number, replacement_date, unit_type, vendor_id, unit_id,
            source_category, technician_name, work_notes, approval_status,
            approved_by, approved_at, created_by_user_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING;`,
          [
            pr.id, pr.report_number, pr.replacement_date, pr.unit_type, pr.vendor_id, pr.unit_id,
            pr.source_category, pr.technician_name, pr.work_notes, pr.approval_status,
            pr.approved_by, pr.approved_at, pr.created_by_user_id, pr.created_at, pr.updated_at
          ]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('part_replacements', 'id'), (SELECT COALESCE(MAX(id), 1) FROM part_replacements));`);
    }

    if (Array.isArray(data.partReplacementItems)) {
      for (const item of data.partReplacementItems) {
        await execute(
          `INSERT INTO part_replacement_items (id, replacement_id, component_name, quantity, unit)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING;`,
          [item.id, item.replacement_id, item.component_name, item.quantity, item.unit]
        );
      }
      await execute(`SELECT setval(pg_get_serial_sequence('part_replacement_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM part_replacement_items));`);
    }

    // 14. Seed Generic Vendor KPI Master Scopes & Rules
    await ensureVendorKpiMasterSeeded();

    console.log('✅ Grand Indonesia dummy portfolio dataset populated successfully!');
  } catch (error) {
    console.error('Error during database seed:', error);
  }
}
