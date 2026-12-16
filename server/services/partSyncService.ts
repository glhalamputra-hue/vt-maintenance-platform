import { execute, queryAll, queryOne } from '../db.js';

export interface ParsedPartItem {
  component_name: string;
  quantity: number;
  unit: 'PCS' | 'SET';
}

const IGNORED_COMPONENTS = new Set([
  '',
  '-',
  'N/A',
  'NA',
  'NONE',
  'TIDAK ADA',
  'TIDAK ADA PENGGANTIAN',
  'NO REPLACEMENT'
]);

/**
 * Parses a ticket.component string such as:
 *   "Handrail (1 SET), Step Chain (2 PCS)"
 *   "Door Sensor (3 pcs)"
 *   "Limit Switch"
 * into structured item rows.
 */
export function parseComponentString(raw?: string | null): ParsedPartItem[] {
  if (!raw || typeof raw !== 'string') return [];
  const trimmedRaw = raw.trim();
  if (!trimmedRaw || IGNORED_COMPONENTS.has(trimmedRaw.toUpperCase())) {
    return [];
  }

  const parts = trimmedRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const items: ParsedPartItem[] = [];

  for (const part of parts) {
    if (IGNORED_COMPONENTS.has(part.toUpperCase())) continue;

    // Pattern 1: "Component Name (2 PCS)" or "Component Name (1 SET)"
    const parenMatch = part.match(/^(.*?)\s*\((\d+)\s*(PCS|SET|UNIT|EA|BH)?\)$/i);
    if (parenMatch) {
      const name = parenMatch[1].trim();
      const qty = Math.max(1, parseInt(parenMatch[2], 10) || 1);
      const rawUnit = (parenMatch[3] || 'PCS').toUpperCase();
      const unit: 'PCS' | 'SET' = rawUnit === 'SET' ? 'SET' : 'PCS';
      if (name && !IGNORED_COMPONENTS.has(name.toUpperCase())) {
        items.push({ component_name: name, quantity: qty, unit });
      }
      continue;
    }

    // Pattern 2: "Component Name x2" or "Component Name 2 PCS"
    const suffixMatch = part.match(/^(.*?)\s+(\d+)\s*(PCS|SET)$/i);
    if (suffixMatch) {
      const name = suffixMatch[1].trim();
      const qty = Math.max(1, parseInt(suffixMatch[2], 10) || 1);
      const unit: 'PCS' | 'SET' = suffixMatch[3].toUpperCase() === 'SET' ? 'SET' : 'PCS';
      if (name && !IGNORED_COMPONENTS.has(name.toUpperCase())) {
        items.push({ component_name: name, quantity: qty, unit });
      }
      continue;
    }

    // Fallback: plain component name -> 1 PCS
    items.push({
      component_name: part,
      quantity: 1,
      unit: 'PCS'
    });
  }

  return items;
}

/**
 * Synchronizes a single Call Center ticket to part_replacements + part_replacement_items.
 * Only tickets with status = 'CLOSE', approval_status = 'Approved', and valid replaced components are included.
 * If the ticket no longer qualifies (reopened, rejected, deleted, or component = N/A), any synced record is removed.
 */
export async function syncTicketToPartReplacement(ticketId: number): Promise<void> {
  const ticket = await queryOne<{
    id: number;
    ticket_number: string;
    problem_date: string;
    close_date: string | null;
    unit_type: string;
    vendor_id: number;
    unit_id: number;
    component: string | null;
    progress: string | null;
    problem_detail_text: string | null;
    reporter_name: string | null;
    closed_by: string | null;
    status: string;
    approval_status: string;
    approved_by: string | null;
    approved_at: string | null;
    created_by_user_id: number | null;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM tickets WHERE id = ?;', [ticketId]);

  if (!ticket || ticket.status !== 'CLOSE' || ticket.approval_status !== 'Approved') {
    await execute('DELETE FROM part_replacements WHERE source_ticket_id = ?;', [ticketId]);
    return;
  }

  const parsedItems = parseComponentString(ticket.component);
  if (parsedItems.length === 0) {
    await execute('DELETE FROM part_replacements WHERE source_ticket_id = ?;', [ticketId]);
    return;
  }

  const replacementDate = (ticket.close_date && ticket.close_date.trim()) || ticket.problem_date;
  const technicianName = (ticket.closed_by && ticket.closed_by.trim()) || (ticket.reporter_name && ticket.reporter_name.trim()) || 'Technician';
  const workNotes = [ticket.problem_detail_text, ticket.progress].filter((s) => s && s.trim()).join(' — ');
  const now = new Date().toISOString();

  const existing = await queryOne<{ id: number }>(
    'SELECT id FROM part_replacements WHERE source_ticket_id = ?;',
    [ticketId]
  );

  let replacementId: number;

  if (existing) {
    replacementId = existing.id;
    await execute(
      `UPDATE part_replacements SET
         report_number = ?,
         replacement_date = ?,
         unit_type = ?,
         vendor_id = ?,
         unit_id = ?,
         source_category = 'Call Center',
         technician_name = ?,
         work_notes = ?,
         approval_status = 'Approved',
         approved_by = ?,
         approved_at = ?,
         rejection_reason = NULL,
         rejected_by = NULL,
         rejected_at = NULL,
         updated_at = ?
       WHERE id = ?;`,
      [
        ticket.ticket_number,
        replacementDate,
        ticket.unit_type,
        ticket.vendor_id,
        ticket.unit_id,
        technicianName,
        workNotes,
        ticket.approved_by || 'Admin',
        ticket.approved_at || now,
        now,
        replacementId
      ]
    );
    await execute('DELETE FROM part_replacement_items WHERE replacement_id = ?;', [replacementId]);
  } else {
    // Ensure report_number doesn't collide with a manual report
    let reportNumber = ticket.ticket_number;
    const collision = await queryOne<{ id: number }>(
      'SELECT id FROM part_replacements WHERE LOWER(report_number) = LOWER(?);',
      [reportNumber]
    );
    if (collision) {
      reportNumber = `CC-${ticket.ticket_number}-${ticket.id}`;
    }

    const insertRes = await execute(
      `INSERT INTO part_replacements (
         report_number, replacement_date, unit_type, vendor_id, unit_id,
         source_category, source_ticket_id, technician_name, work_notes,
         approval_status, approved_by, approved_at,
         created_by_user_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 'Call Center', ?, ?, ?, 'Approved', ?, ?, ?, ?, ?);`,
      [
        reportNumber,
        replacementDate,
        ticket.unit_type,
        ticket.vendor_id,
        ticket.unit_id,
        ticket.id,
        technicianName,
        workNotes,
        ticket.approved_by || 'Admin',
        ticket.approved_at || now,
        ticket.created_by_user_id,
        ticket.created_at || now,
        now
      ]
    );
    replacementId = Number(insertRes.lastInsertRowid);
  }

  for (const item of parsedItems) {
    await execute(
      `INSERT INTO part_replacement_items (replacement_id, component_name, quantity, unit)
       VALUES (?, ?, ?, ?);`,
      [replacementId, item.component_name, item.quantity, item.unit]
    );
  }
}

/**
 * Backfills all existing historical Call Center tickets (status = 'CLOSE' AND approval_status = 'Approved')
 * with valid component replacements into part_replacements. Safe and idempotent.
 */
export async function backfillCallCenterPartReplacements(): Promise<number> {
  try {
    const qualifyingTickets = await queryAll<{ id: number }>(
      `SELECT t.id
       FROM tickets t
       LEFT JOIN part_replacements pr ON pr.source_ticket_id = t.id
       WHERE t.status = 'CLOSE'
         AND t.approval_status = 'Approved'
         AND t.component IS NOT NULL
         AND TRIM(t.component) != ''
         AND UPPER(TRIM(t.component)) != 'N/A'
         AND pr.id IS NULL
       ORDER BY t.id ASC;`
    );

    let syncedCount = 0;
    for (const row of qualifyingTickets) {
      await syncTicketToPartReplacement(row.id);
      syncedCount++;
    }

    // Also clean up any orphaned synced records whose source ticket is no longer CLOSE + Approved
    await execute(
      `DELETE FROM part_replacements pr
       WHERE pr.source_ticket_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM tickets t
           WHERE t.id = pr.source_ticket_id
             AND t.status = 'CLOSE'
             AND t.approval_status = 'Approved'
             AND t.component IS NOT NULL
             AND TRIM(t.component) != ''
             AND UPPER(TRIM(t.component)) != 'N/A'
         );`
    );

    if (syncedCount > 0) {
      console.log(`🔄 Backfilled ${syncedCount} approved Call Center tickets into Part Replacement Reporting.`);
    }
    return syncedCount;
  } catch (err: any) {
    console.warn('Part replacement backfill notice:', err?.message || err);
    return 0;
  }
}
