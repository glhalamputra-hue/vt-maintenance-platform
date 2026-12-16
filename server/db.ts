import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { pool, createPool } from '../src/db/index.ts';
import { isTransientPgConnectionError } from '../src/db/pgErrorUtils.ts';

export { pool, createPool };

const txStorage = new AsyncLocalStorage<pg.PoolClient>();

function getExecutor(): pg.Pool | pg.PoolClient {
  return txStorage.getStore() || pool;
}

async function runQuery<T extends pg.QueryResultRow = any>(
  cleanSql: string,
  cleanParams: any[]
): Promise<pg.QueryResult<T>> {
  const txClient = txStorage.getStore();
  const executor = txClient || pool;
  try {
    return await executor.query<T>(cleanSql, cleanParams);
  } catch (error) {
    // Outside an active transaction, retry once on transient idle/scale-to-zero disconnects
    if (!txClient && isTransientPgConnectionError(error)) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        return await pool.query<T>(cleanSql, cleanParams);
      } catch (retryError) {
        console.error('Database query execution error (after retry):', retryError);
        throw retryError;
      }
    }
    console.error('Database query execution error:', error);
    throw error;
  }
}

export async function getDb(): Promise<pg.Pool> {
  return pool;
}

export function convertSql(sql: string): string {
  let paramIndex = 1;
  return sql.replace(/\?/g, () => `$${paramIndex++}`);
}

const tablesWithId = [
  'tickets', 'users', 'vendors', 'units', 'problem_types',
  'breakdown_types', 'problem_details', 'error_codes',
  'components', 'ticket_closure_histories', 'status_histories', 'audit_logs',
  'part_replacements', 'part_replacement_items',
  'pm_reports', 'pm_activities', 'pm_findings', 'pm_schedules',
  'vendor_contract_scopes', 'vendor_kpi_rules', 'vendor_kpi_records',
  'vendor_penalty_records', 'vendor_corrective_actions'
];

/**
 * Execute a query that returns multiple rows
 */
export async function queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const cleanParams = params.map(p => (p === undefined ? null : p));
  const cleanSql = convertSql(sql);
  const res = await runQuery(cleanSql, cleanParams);
  return res.rows as T[];
}

/**
 * Execute a query that returns a single row
 */
export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Execute an INSERT, UPDATE, or DELETE query and return affected changes and inserted ID
 */
export async function execute(sql: string, params: any[] = []): Promise<{ changes: number; lastInsertRowid: number }> {
  const cleanParams = params.map(p => (p === undefined ? null : p));
  let cleanSql = convertSql(sql).trim();

  const isInsert = cleanSql.toUpperCase().startsWith('INSERT');
  const matchesTableWithId = tablesWithId.some(tbl =>
    new RegExp(`into\\s+${tbl}\\b`, 'i').test(cleanSql)
  );

  if (isInsert && matchesTableWithId && !cleanSql.toUpperCase().includes('RETURNING')) {
    cleanSql = cleanSql.replace(/;+$/, '') + ' RETURNING id;';
  }

  const res = await runQuery(cleanSql, cleanParams);

  let lastInsertRowid = 0;
  if (res.rows && res.rows.length > 0 && res.rows[0].id !== undefined) {
    lastInsertRowid = Number(res.rows[0].id);
  }

  return {
    changes: res.rowCount || 0,
    lastInsertRowid
  };
}

/**
 * Run operations within a transaction using AsyncLocalStorage
 */
export async function transaction<T>(callback: () => Promise<T> | T): Promise<T> {
  const existingClient = txStorage.getStore();
  if (existingClient) {
    return await callback();
  }

  let client: pg.PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
  } catch (connectErr) {
    if (client) {
      client.release(true);
      client = undefined;
    }
    if (isTransientPgConnectionError(connectErr)) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      client = await pool.connect();
      try {
        await client.query('BEGIN');
      } catch (retryErr) {
        client.release(true);
        throw retryErr;
      }
    } else {
      throw connectErr;
    }
  }

  let hasFatalError = false;
  try {
    const result = await txStorage.run(client, async () => {
      return await callback();
    });
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (isTransientPgConnectionError(error)) {
      hasFatalError = true;
    }
    try {
      if (!hasFatalError) {
        await client.query('ROLLBACK');
      }
    } catch {
      hasFatalError = true;
    }
    throw error;
  } finally {
    client.release(hasFatalError);
  }
}

let schemaReadyPromise: Promise<void> | null = null;

/**
 * Ensures newer tables and columns exist on hosted external PostgreSQL databases
 * (e.g. Neon/Supabase on Vercel) where Drizzle push is not executed during build.
 * Performs a single fast read-only information_schema check first; skips DDL if already synced.
 */
export function ensureSchemaReady(): Promise<void> {
  if (schemaReadyPromise) {
    return schemaReadyPromise;
  }

  schemaReadyPromise = (async () => {
    const executor = getExecutor();
    try {
      const checkRes = await executor.query<{
        has_pr: boolean;
        has_pri: boolean;
        has_pr_source_ticket: boolean;
        has_pr_source_pm: boolean;
        has_pm_reports: boolean;
        has_pm_activities: boolean;
        has_pm_findings: boolean;
        has_pm_schedules: boolean;
        has_cat: boolean;
        has_cat_by: boolean;
        has_cat_at: boolean;
        has_shut: boolean;
        has_pm: boolean;
        has_comp_ut: boolean;
        has_vkpi_scopes: boolean;
        has_vkpi_rules: boolean;
        has_vkpi_records: boolean;
        has_vkpi_penalties: boolean;
        has_vkpi_actions: boolean;
      }>(`
        SELECT
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'part_replacements') AS has_pr,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'part_replacement_items') AS has_pri,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'part_replacements' AND column_name = 'source_ticket_id') AS has_pr_source_ticket,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'part_replacements' AND column_name = 'source_pm_id') AS has_pr_source_pm,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pm_reports') AS has_pm_reports,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pm_activities') AS has_pm_activities,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pm_findings') AS has_pm_findings,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pm_schedules') AS has_pm_schedules,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tickets' AND column_name = 'coordinator_category') AS has_cat,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tickets' AND column_name = 'categorized_by') AS has_cat_by,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tickets' AND column_name = 'categorized_at') AS has_cat_at,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tickets' AND column_name = 'is_escalator_shutdown') AS has_shut,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tickets' AND column_name = 'last_pm_date') AS has_pm,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'components' AND column_name = 'unit_type') AS has_comp_ut,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vendor_contract_scopes') AS has_vkpi_scopes,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vendor_kpi_rules') AS has_vkpi_rules,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vendor_kpi_records') AS has_vkpi_records,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vendor_penalty_records') AS has_vkpi_penalties,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vendor_corrective_actions') AS has_vkpi_actions;
      `);

      const row = checkRes.rows[0];
      const schemaAlreadyComplete = Boolean(
        row &&
          row.has_pr &&
          row.has_pri &&
          row.has_pr_source_ticket &&
          row.has_pr_source_pm &&
          row.has_pm_reports &&
          row.has_pm_activities &&
          row.has_pm_findings &&
          row.has_pm_schedules &&
          row.has_cat &&
          row.has_cat_by &&
          row.has_cat_at &&
          row.has_shut &&
          row.has_pm &&
          row.has_comp_ut &&
          row.has_vkpi_scopes &&
          row.has_vkpi_rules &&
          row.has_vkpi_records &&
          row.has_vkpi_penalties &&
          row.has_vkpi_actions
      );

      const ddlStatements: string[] = [];

      if (!schemaAlreadyComplete) {

      if (!row?.has_comp_ut) {
        ddlStatements.push(
          `ALTER TABLE components ADD COLUMN IF NOT EXISTS unit_type TEXT NOT NULL DEFAULT 'Eskalator';`
        );
      }
      if (!row?.has_shut) {
        ddlStatements.push(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS is_escalator_shutdown INTEGER;`);
      }
      if (!row?.has_pm) {
        ddlStatements.push(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_pm_date TEXT;`);
      }
      if (!row?.has_cat) {
        ddlStatements.push(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS coordinator_category TEXT;`);
      }
      if (!row?.has_cat_by) {
        ddlStatements.push(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS categorized_by TEXT;`);
      }
      if (!row?.has_cat_at) {
        ddlStatements.push(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS categorized_at TEXT;`);
      }

      if (!row?.has_pm_reports) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS pm_reports (
            id SERIAL PRIMARY KEY,
            report_number TEXT NOT NULL UNIQUE,
            pm_date TEXT NOT NULL,
            unit_type TEXT NOT NULL,
            vendor_id INTEGER NOT NULL REFERENCES vendors(id),
            unit_id INTEGER NOT NULL REFERENCES units(id),
            area TEXT,
            pm_type TEXT NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            duration_minutes INTEGER NOT NULL,
            is_overnight INTEGER NOT NULL DEFAULT 0,
            pic_gi_1 TEXT NOT NULL,
            pic_gi_2 TEXT,
            vendor_technicians TEXT NOT NULL DEFAULT '[]',
            checklist_items TEXT NOT NULL DEFAULT '[]',
            finding_status TEXT NOT NULL DEFAULT 'none',
            outstanding TEXT,
            note TEXT,
            whatsapp_text TEXT NOT NULL,
            approval_status TEXT NOT NULL DEFAULT 'Pending Approval',
            approved_by TEXT,
            approved_at TEXT,
            rejection_reason TEXT,
            rejected_by TEXT,
            rejected_at TEXT,
            created_by_user_id INTEGER REFERENCES users(id),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
        `);
      }

      if (!row?.has_pm_activities) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS pm_activities (
            id SERIAL PRIMARY KEY,
            pm_report_id INTEGER NOT NULL REFERENCES pm_reports(id) ON DELETE CASCADE,
            component_name TEXT NOT NULL,
            locations TEXT NOT NULL DEFAULT '[]',
            activities TEXT NOT NULL DEFAULT '[]',
            is_replacement INTEGER NOT NULL DEFAULT 0,
            quantity TEXT,
            uom TEXT DEFAULT 'pcs'
          );
        `);
      }

      if (!row?.has_pm_findings) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS pm_findings (
            id SERIAL PRIMARY KEY,
            pm_report_id INTEGER NOT NULL REFERENCES pm_reports(id) ON DELETE CASCADE,
            component_name TEXT NOT NULL,
            issue_condition TEXT NOT NULL,
            location TEXT
          );
        `);
      }

      if (!row?.has_pm_schedules) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS pm_schedules (
            id SERIAL PRIMARY KEY,
            unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
            vendor_id INTEGER NOT NULL REFERENCES vendors(id),
            unit_type TEXT NOT NULL,
            period_year INTEGER NOT NULL,
            period_month INTEGER NOT NULL,
            planned_date TEXT NOT NULL,
            pm_type TEXT,
            is_excluded INTEGER NOT NULL DEFAULT 0,
            exclusion_reason TEXT,
            notes TEXT,
            created_by TEXT NOT NULL,
            updated_by TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
        `);
        ddlStatements.push(`
          CREATE UNIQUE INDEX IF NOT EXISTS pm_schedules_unit_period_idx
          ON pm_schedules (unit_id, period_year, period_month);
        `);
      }

      if (!row?.has_pr) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS part_replacements (
            id SERIAL PRIMARY KEY,
            report_number TEXT NOT NULL UNIQUE,
            replacement_date TEXT NOT NULL,
            unit_type TEXT NOT NULL,
            vendor_id INTEGER NOT NULL REFERENCES vendors(id),
            unit_id INTEGER NOT NULL REFERENCES units(id),
            source_category TEXT NOT NULL DEFAULT 'Preventive Maintenance',
            source_ticket_id INTEGER UNIQUE REFERENCES tickets(id) ON DELETE CASCADE,
            source_pm_id INTEGER UNIQUE REFERENCES pm_reports(id) ON DELETE CASCADE,
            technician_name TEXT NOT NULL,
            work_notes TEXT,
            approval_status TEXT NOT NULL DEFAULT 'Pending Approval',
            approved_by TEXT,
            approved_at TEXT,
            rejection_reason TEXT,
            rejected_by TEXT,
            rejected_at TEXT,
            created_by_user_id INTEGER REFERENCES users(id),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
        `);
      } else {
        if (!row?.has_pr_source_ticket) {
          ddlStatements.push(
            `ALTER TABLE part_replacements ADD COLUMN IF NOT EXISTS source_ticket_id INTEGER UNIQUE REFERENCES tickets(id) ON DELETE CASCADE;`
          );
        }
        if (!row?.has_pr_source_pm) {
          ddlStatements.push(
            `ALTER TABLE part_replacements ADD COLUMN IF NOT EXISTS source_pm_id INTEGER UNIQUE REFERENCES pm_reports(id) ON DELETE CASCADE;`
          );
        }
      }

      if (!row?.has_pri) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS part_replacement_items (
            id SERIAL PRIMARY KEY,
            replacement_id INTEGER NOT NULL REFERENCES part_replacements(id) ON DELETE CASCADE,
            component_name TEXT NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 1,
            unit TEXT NOT NULL DEFAULT 'PCS'
          );
        `);
      }

      if (!row?.has_vkpi_scopes) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS vendor_contract_scopes (
            id SERIAL PRIMARY KEY,
            scope_code TEXT NOT NULL UNIQUE,
            vendor_name TEXT NOT NULL,
            vendor_key TEXT NOT NULL,
            equipment_type TEXT NOT NULL,
            scope_label TEXT NOT NULL,
            contract_unit_count INTEGER NOT NULL,
            contract_start_date TEXT NOT NULL,
            contract_end_date TEXT NOT NULL,
            monthly_unit_rate TEXT,
            avg_monthly_unit_rate TEXT,
            total_contract_value TEXT,
            operating_hours_per_day TEXT,
            operating_hours_verified INTEGER NOT NULL DEFAULT 0,
            contract_version TEXT NOT NULL DEFAULT 'v1.0',
            effective_date TEXT NOT NULL,
            notes TEXT,
            updated_by TEXT,
            updated_at TEXT NOT NULL
          );
        `);
      }

      if (!row?.has_vkpi_rules) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS vendor_kpi_rules (
            id SERIAL PRIMARY KEY,
            kpi_code TEXT NOT NULL UNIQUE,
            scope_code TEXT NOT NULL,
            vendor_key TEXT NOT NULL,
            equipment_type TEXT NOT NULL,
            kpi_name TEXT NOT NULL,
            kpi_category TEXT NOT NULL,
            contractual_description TEXT NOT NULL,
            methodology TEXT NOT NULL,
            evaluation_frequency TEXT NOT NULL,
            penalty_evaluation_frequency TEXT NOT NULL,
            target_type TEXT NOT NULL,
            target_value TEXT,
            target_display TEXT NOT NULL,
            target_unit TEXT NOT NULL,
            tolerance_text TEXT,
            tolerance_days INTEGER,
            applicable_unit_count INTEGER,
            calculation_method TEXT NOT NULL,
            data_source TEXT NOT NULL,
            contractual_exclusions TEXT,
            penalty_rule_type TEXT NOT NULL,
            penalty_formula_text TEXT NOT NULL,
            penalty_multiplier TEXT,
            contract_reference TEXT,
            verification_status TEXT NOT NULL DEFAULT 'verified',
            verification_note TEXT,
            effective_date TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 100,
            updated_by TEXT,
            updated_at TEXT NOT NULL
          );
        `);
      }

      if (!row?.has_vkpi_records) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS vendor_kpi_records (
            id SERIAL PRIMARY KEY,
            scope_code TEXT NOT NULL,
            kpi_code TEXT NOT NULL,
            period_year INTEGER NOT NULL,
            period_month INTEGER,
            period_quarter INTEGER,
            period_half INTEGER,
            unit_code TEXT,
            record_type TEXT NOT NULL,
            actual_value TEXT,
            target_count INTEGER,
            planned_date TEXT,
            actual_date TEXT,
            expiry_date TEXT,
            application_date TEXT,
            working_hours_segment TEXT,
            has_hard_copy INTEGER,
            has_soft_copy INTEGER,
            is_excluded INTEGER NOT NULL DEFAULT 0,
            exclusion_reason TEXT,
            status_override TEXT,
            notes TEXT,
            created_by TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
        `);
      }

      if (!row?.has_vkpi_penalties) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS vendor_penalty_records (
            id SERIAL PRIMARY KEY,
            scope_code TEXT NOT NULL,
            kpi_code TEXT NOT NULL,
            evaluation_period_key TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'estimated',
            estimated_amount TEXT,
            verified_amount TEXT,
            applied_amount TEXT,
            notes TEXT,
            verified_by TEXT,
            verified_at TEXT,
            applied_by TEXT,
            applied_at TEXT,
            updated_at TEXT NOT NULL
          );
        `);
      }

      if (!row?.has_vkpi_actions) {
        ddlStatements.push(`
          CREATE TABLE IF NOT EXISTS vendor_corrective_actions (
            id SERIAL PRIMARY KEY,
            scope_code TEXT NOT NULL,
            vendor_name TEXT NOT NULL,
            kpi_code TEXT NOT NULL,
            kpi_name TEXT NOT NULL,
            unit_code TEXT,
            incident_date TEXT NOT NULL,
            source_ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
            source_ticket_number TEXT,
            root_cause TEXT NOT NULL,
            corrective_action TEXT NOT NULL,
            pic TEXT NOT NULL,
            due_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Open',
            closed_at TEXT,
            created_by TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
        `);
      }

      for (const stmt of ddlStatements) {
        try {
          await executor.query(stmt);
        } catch (ddlErr: any) {
          console.warn('Schema DDL notice:', ddlErr?.message || ddlErr);
        }
      }
      }
    } catch (err) {
      // Reset so next request can retry if DB had a transient wake-up error
      schemaReadyPromise = null;
      throw err;
    }
  })();

  return schemaReadyPromise;
}

/**
 * Startup database maintenance:
 * Ensures missing hosted schema objects exist, syncs sequences, and seeds default data.
 */
export async function runMigrations(): Promise<void> {
  const executor = getExecutor();

  try {
    await ensureSchemaReady();
  } catch (err: any) {
    console.warn('Schema ensure notice:', err?.message || err);
  }

  const syncSequencesSql = `
    DO $$
    BEGIN
      PERFORM setval(pg_get_serial_sequence('tickets', 'id'), COALESCE((SELECT MAX(id) FROM tickets), 1));
      PERFORM setval(pg_get_serial_sequence('status_histories', 'id'), COALESCE((SELECT MAX(id) FROM status_histories), 1));
      PERFORM setval(pg_get_serial_sequence('ticket_closure_histories', 'id'), COALESCE((SELECT MAX(id) FROM ticket_closure_histories), 1));
      PERFORM setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1));
      PERFORM setval(pg_get_serial_sequence('units', 'id'), COALESCE((SELECT MAX(id) FROM units), 1));
      PERFORM setval(pg_get_serial_sequence('vendors', 'id'), COALESCE((SELECT MAX(id) FROM vendors), 1));
      PERFORM setval(pg_get_serial_sequence('problem_types', 'id'), COALESCE((SELECT MAX(id) FROM problem_types), 1));
      PERFORM setval(pg_get_serial_sequence('breakdown_types', 'id'), COALESCE((SELECT MAX(id) FROM breakdown_types), 1));
      PERFORM setval(pg_get_serial_sequence('problem_details', 'id'), COALESCE((SELECT MAX(id) FROM problem_details), 1));
      PERFORM setval(pg_get_serial_sequence('error_codes', 'id'), COALESCE((SELECT MAX(id) FROM error_codes), 1));
      PERFORM setval(pg_get_serial_sequence('components', 'id'), COALESCE((SELECT MAX(id) FROM components), 1));
      PERFORM setval(pg_get_serial_sequence('audit_logs', 'id'), COALESCE((SELECT MAX(id) FROM audit_logs), 1));
      PERFORM setval(pg_get_serial_sequence('part_replacements', 'id'), COALESCE((SELECT MAX(id) FROM part_replacements), 1));
      PERFORM setval(pg_get_serial_sequence('part_replacement_items', 'id'), COALESCE((SELECT MAX(id) FROM part_replacement_items), 1));
      PERFORM setval(pg_get_serial_sequence('pm_reports', 'id'), COALESCE((SELECT MAX(id) FROM pm_reports), 1));
      PERFORM setval(pg_get_serial_sequence('pm_activities', 'id'), COALESCE((SELECT MAX(id) FROM pm_activities), 1));
      PERFORM setval(pg_get_serial_sequence('pm_findings', 'id'), COALESCE((SELECT MAX(id) FROM pm_findings), 1));
      PERFORM setval(pg_get_serial_sequence('pm_schedules', 'id'), COALESCE((SELECT MAX(id) FROM pm_schedules), 1));
      PERFORM setval(pg_get_serial_sequence('vendor_contract_scopes', 'id'), COALESCE((SELECT MAX(id) FROM vendor_contract_scopes), 1));
      PERFORM setval(pg_get_serial_sequence('vendor_kpi_rules', 'id'), COALESCE((SELECT MAX(id) FROM vendor_kpi_rules), 1));
      PERFORM setval(pg_get_serial_sequence('vendor_kpi_records', 'id'), COALESCE((SELECT MAX(id) FROM vendor_kpi_records), 1));
      PERFORM setval(pg_get_serial_sequence('vendor_penalty_records', 'id'), COALESCE((SELECT MAX(id) FROM vendor_penalty_records), 1));
      PERFORM setval(pg_get_serial_sequence('vendor_corrective_actions', 'id'), COALESCE((SELECT MAX(id) FROM vendor_corrective_actions), 1));
    EXCEPTION WHEN OTHERS THEN
      -- ignore sequence warning
    END $$;
  `;

  try {
    await executor.query(syncSequencesSql);
  } catch {
    // ignore sequence sync notice on restricted connections
  }

  // Seed initial standard Elevator components if none exist yet (DML runs even if DDL is managed externally)
  try {
    const elevatorCompCount = await queryOne<{ c: number | string }>(
      "SELECT COUNT(*) as c FROM components WHERE unit_type = 'Elevator';"
    );
    if (Number(elevatorCompCount?.c || 0) === 0) {
      const defaultElevatorComponents = [
        'Door Sensor / Light Curtain',
        'Door Roller / Hanger Roller',
        'Door Contact / Interlock Switch',
        'Door Belt / Door Motor',
        'Hoist Rope / Wire Rope',
        'Brake Pad / Brake Lining',
        'Inverter / VVVF Drive',
        'Main PCB / Controller Board',
        'COP / LOP Push Button',
        'Floor Display / Indicator',
        'Rotary Encoder',
        'Limit Switch / Leveling Sensor',
        'Car Fan / Blower',
        'Guide Shoe Liner',
        'Contactor / Relay',
        'Emergency Battery / ARD',
        'Safety Gear / Governor Switch',
        'Traveling Cable',
        'Cabin Lighting / LED Lamp'
      ];
      for (let i = 0; i < defaultElevatorComponents.length; i++) {
        await executor.query(
          `INSERT INTO components (name, unit_type, sort_order, is_active)
           VALUES ($1, 'Elevator', $2, 1)
           ON CONFLICT (name) DO NOTHING;`,
          [defaultElevatorComponents[i], (i + 1) * 10]
        );
      }
    }
  } catch (err: any) {
    console.warn('Elevator component seed notice:', err?.message || err);
  }
}
