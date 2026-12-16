import { execute, queryAll, queryOne } from '../db.js';

function safeParseArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/**
 * Synchronizes an Approved Preventive Maintenance report's component replacements
 * into part_replacements + part_replacement_items (source_category = 'Preventive Maintenance').
 * Idempotent 1-to-1 sync via part_replacements.source_pm_id.
 * If the PM report is deleted, rejected, pending, or has no replacement activities,
 * any previously synced part_replacements record is cleanly removed.
 */
export async function syncPmToPartReplacement(pmReportId: number): Promise<number | null> {
  const pm = await queryOne<{
    id: number;
    report_number: string;
    pm_date: string;
    unit_type: string;
    vendor_id: number;
    unit_id: number;
    pm_type: string;
    duration_minutes: number;
    pic_gi_1: string;
    pic_gi_2: string | null;
    vendor_technicians: string;
    note: string | null;
    approval_status: string;
    approved_by: string | null;
    approved_at: string | null;
    created_by_user_id: number | null;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM pm_reports WHERE id = ?;', [pmReportId]);

  if (!pm || pm.approval_status !== 'Approved') {
    await execute('DELETE FROM part_replacements WHERE source_pm_id = ?;', [pmReportId]);
    return null;
  }

  const replacementActivities = await queryAll<{
    id: number;
    component_name: string;
    locations: string;
    activities: string;
    is_replacement: number;
    quantity: string | null;
    uom: string | null;
  }>(
    'SELECT * FROM pm_activities WHERE pm_report_id = ? AND is_replacement = 1 ORDER BY id ASC;',
    [pmReportId]
  );

  if (replacementActivities.length === 0) {
    await execute('DELETE FROM part_replacements WHERE source_pm_id = ?;', [pmReportId]);
    return null;
  }

  const now = new Date().toISOString();
  const giNames = [pm.pic_gi_1, pm.pic_gi_2].filter((s) => s && s.trim()).join(', ');
  const vendorTechs = safeParseArray(pm.vendor_technicians);
  const technicianName = giNames || vendorTechs.join(', ') || 'Technician';

  const detailSummaries: string[] = [];
  const itemsToInsert: Array<{ component_name: string; quantity: number; unit: 'PCS' | 'SET' }> = [];

  for (const act of replacementActivities) {
    const compName = String(act.component_name || '').trim();
    if (!compName) continue;
    const locs = safeParseArray(act.locations);
    const rawQty = Number(act.quantity);
    const uom = String(act.uom || 'pcs').toLowerCase();
    const mappedUnit: 'PCS' | 'SET' = uom === 'set' ? 'SET' : 'PCS';
    const intQty = Number.isFinite(rawQty) && rawQty > 0 ? Math.max(1, Math.round(rawQty)) : 1;

    itemsToInsert.push({
      component_name: compName,
      quantity: intQty,
      unit: mappedUnit
    });

    const locText = locs.length > 0 ? ` (${locs.join(', ')})` : '';
    const qtyText = act.quantity ? `${act.quantity} ${uom}` : `${intQty} ${mappedUnit}`;
    detailSummaries.push(`${compName}${locText}: ${qtyText}`);
  }

  if (itemsToInsert.length === 0) {
    await execute('DELETE FROM part_replacements WHERE source_pm_id = ?;', [pmReportId]);
    return null;
  }

  const workNotesParts = [
    `Auto-sync dari ${pm.report_number} (PM Tipe ${pm.pm_type}, ${pm.duration_minutes} menit)`,
    vendorTechs.length > 0 ? `Teknisi Vendor: ${vendorTechs.join(', ')}` : '',
    detailSummaries.length > 0 ? `Rincian: ${detailSummaries.join('; ')}` : '',
    pm.note && pm.note.trim() ? `Catatan: ${pm.note.trim()}` : ''
  ].filter(Boolean);
  const workNotes = workNotesParts.join(' — ');

  const existing = await queryOne<{ id: number }>(
    'SELECT id FROM part_replacements WHERE source_pm_id = ?;',
    [pmReportId]
  );

  let replacementId: number;

  if (existing) {
    replacementId = existing.id;
    await execute(
      `UPDATE part_replacements SET
         replacement_date = ?,
         unit_type = ?,
         vendor_id = ?,
         unit_id = ?,
         source_category = 'Preventive Maintenance',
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
        pm.pm_date,
        pm.unit_type,
        pm.vendor_id,
        pm.unit_id,
        technicianName,
        workNotes,
        pm.approved_by || 'Admin',
        pm.approved_at || now,
        now,
        replacementId
      ]
    );
    await execute('DELETE FROM part_replacement_items WHERE replacement_id = ?;', [replacementId]);
  } else {
    let reportNumber = `PR-${pm.report_number}`;
    const collision = await queryOne<{ id: number }>(
      'SELECT id FROM part_replacements WHERE LOWER(report_number) = LOWER(?);',
      [reportNumber]
    );
    if (collision) {
      reportNumber = `PR-${pm.report_number}-${pm.id}`;
    }

    const insertRes = await execute(
      `INSERT INTO part_replacements (
         report_number, replacement_date, unit_type, vendor_id, unit_id,
         source_category, source_pm_id, technician_name, work_notes,
         approval_status, approved_by, approved_at,
         created_by_user_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 'Preventive Maintenance', ?, ?, ?, 'Approved', ?, ?, ?, ?, ?);`,
      [
        reportNumber,
        pm.pm_date,
        pm.unit_type,
        pm.vendor_id,
        pm.unit_id,
        pm.id,
        technicianName,
        workNotes,
        pm.approved_by || 'Admin',
        pm.approved_at || now,
        pm.created_by_user_id,
        pm.created_at || now,
        now
      ]
    );
    replacementId = Number(insertRes.lastInsertRowid);
  }

  for (const item of itemsToInsert) {
    await execute(
      `INSERT INTO part_replacement_items (replacement_id, component_name, quantity, unit)
       VALUES (?, ?, ?, ?);`,
      [replacementId, item.component_name, item.quantity, item.unit]
    );
  }

  return replacementId;
}
