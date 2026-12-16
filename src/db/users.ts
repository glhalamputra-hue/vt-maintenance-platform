import { eq, isNotNull, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export interface SyncedUserRecord {
  id: number;
  uid: string | null;
  email: string;
  name: string;
  role: 'Admin' | 'Coordinator' | 'Teknisi' | 'Vendor';
  is_active: number;
}

function toSyncedUser(row: typeof users.$inferSelect): SyncedUserRecord {
  return {
    id: row.id,
    uid: row.uid ?? null,
    email: row.email,
    name: row.name,
    role: row.role as SyncedUserRecord['role'],
    is_active: row.isActive,
  };
}

/**
 * Atomically synchronizes a Firebase Auth user with the PostgreSQL `users` table.
 * Links by existing `uid` or matching case-insensitive `email`, or creates a new record.
 */
export async function getOrCreateFirebaseUser(
  uid: string,
  email: string,
  displayName?: string | null
): Promise<SyncedUserRecord> {
  const normalizedEmail = email.trim().toLowerCase();
  const fallbackName =
    displayName?.trim() ||
    normalizedEmail.split('@')[0]?.replace(/[._-]+/g, ' ') ||
    'Engineering User';
  const nowIso = new Date().toISOString();

  try {
    // 1. Check if user already exists with matching email (e.g. pre-seeded Engineering account)
    const existingByEmail = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (existingByEmail.length > 0) {
      const existing = existingByEmail[0];
      if (existing.uid !== uid) {
        const [updated] = await db
          .update(users)
          .set({
            uid,
            updatedAt: nowIso,
          })
          .where(eq(users.id, existing.id))
          .returning();
        return toSyncedUser(updated);
      }
      return toSyncedUser(existing);
    }

    // 2. Determine default role for brand-new Google users:
    // First Firebase-linked user gets Admin access; subsequent unknown users default to Teknisi.
    const linkedUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(isNotNull(users.uid))
      .limit(1);
    const defaultRole = linkedUsers.length === 0 ? 'Admin' : 'Teknisi';

    // 3. Atomic upsert on `uid` to prevent concurrent login race conditions
    const [upserted] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        passwordHash: 'FIREBASE_AUTH_MANAGED',
        name: fallbackName,
        role: defaultRole,
        isActive: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          name: fallbackName,
          updatedAt: nowIso,
        },
      })
      .returning();

    return toSyncedUser(upserted);
  } catch (error) {
    console.error('Database Firebase user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserById(userId: number): Promise<SyncedUserRecord | null> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return rows.length > 0 ? toSyncedUser(rows[0]) : null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
