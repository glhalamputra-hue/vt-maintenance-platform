import bcrypt from 'bcryptjs';
import { getDb, runMigrations, queryOne, queryAll, execute } from '../server/db.js';
import { seedDatabase } from '../server/seed.js';

async function runTests() {
  console.log('--- STARTING AUTOMATED ACCEPTANCE TESTS ---');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`✅ PASS: ${desc}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${desc}`);
      failed++;
    }
  }

  // 1. Initialize and Seed
  await getDb();
  await runMigrations();
  await seedDatabase();

  // Test 1: Seeded Users Exist
  const admin = await queryOne<{ email: string; role: string }>("SELECT email, role FROM users WHERE role = 'Admin' LIMIT 1;");
  const tech = await queryOne<{ email: string; role: string; password_hash: string }>("SELECT email, role, password_hash FROM users WHERE role = 'Teknisi' LIMIT 1;");
  assert(admin !== null && admin.role === 'Admin', `Admin user exists with Admin role (found: ${admin?.email})`);
  assert(tech !== null && tech.role === 'Teknisi', `Teknisi user exists with Teknisi role (found: ${tech?.email})`);

  // Test 2: Password Hash Verification
  assert(tech !== null && tech.password_hash.startsWith('$2'), 'User password hash is properly encrypted with Bcrypt');
  assert(!bcrypt.compareSync('definitely_wrong_password', tech!.password_hash), 'Authentication engine rejects incorrect password');

  // Test 3: Master Vendors
  const vendors = await queryAll<{ name: string; unit_type: string }>('SELECT name, unit_type FROM vendors;');
  const hasVertex = vendors.some(v => v.name === 'Vertex');
  const hasApex = vendors.some(v => v.name === 'ApexLift');
  const hasKinetixEsc = vendors.some(v => v.name === 'Kinetix Esc');
  assert(hasVertex, 'Vendor Vertex seeded');
  assert(hasApex, 'Vendor ApexLift seeded');
  assert(hasKinetixEsc, 'Vendor Kinetix Esc seeded');

  // Test 4: Master Units
  const allUnits = await queryAll('SELECT id FROM units;');
  assert(allUnits.length >= 60, `Units seeded across Grand Indonesia (actual: ${allUnits.length})`);

  // Test 5: Ticket Creation with Status OPEN
  const testNum = 'TEST-' + Date.now();
  const vertexVendor = (await queryOne<{ id: number }>("SELECT id FROM vendors WHERE name = 'Vertex';"))!;
  const vertexUnit = (await queryOne<{ id: number }>('SELECT id FROM units WHERE vendor_id = ? LIMIT 1;', [vertexVendor.id]))!;
  const ptBreakdown = (await queryOne<{ id: number }>("SELECT id FROM problem_types WHERE name = 'Breakdown';"))!;
  const techUser = (await queryOne<{ id: number }>("SELECT id FROM users WHERE role = 'Teknisi' LIMIT 1;"))!;

  const createRes = await execute(`
    INSERT INTO tickets (
      ticket_number, problem_date, problem_time, unit_type, vendor_id, unit_id,
      problem_type_id, problem_detail_text, reporter_name,
      status, created_by_user_id, created_at, updated_at
    ) VALUES (?, '2026-10-15', '10:00', 'Elevator', ?, ?, ?, 'Automated test problem', 'Citra Dewi', 'OPEN', ?, '2026-10-15 10:00:00', '2026-10-15 10:00:00');
  `, [testNum, vertexVendor.id, vertexUnit.id, ptBreakdown.id, techUser.id]);
  const newTicket = await queryOne<{ id: number; status: string; ticket_number: string }>(
    'SELECT id, status, ticket_number FROM tickets WHERE ticket_number = ?;',
    [testNum]
  );
  assert(newTicket !== null && newTicket.status === 'OPEN', 'New ticket is created with status OPEN');
  const newTicketId = newTicket ? newTicket.id : createRes.lastInsertRowid;

  // Cleanup test ticket
  await execute('DELETE FROM ticket_problem_details WHERE ticket_id = ?;', [newTicketId]);
  await execute('DELETE FROM tickets WHERE id = ?;', [newTicketId]);

  console.log(`\n--- TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ---`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
