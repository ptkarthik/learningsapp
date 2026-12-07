import { and, eq, inArray, learnerProfiles, userRoles, users, type Db, sql } from '@devskill/db';
import type { Role } from '@devskill/shared';

export async function getRoles(db: Db, userId: string): Promise<Role[]> {
  const rows = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  return rows.map((r) => r.role);
}

/** Create the learner profile and default role for a new user (idempotent). */
export async function provisionUser(db: Db, userId: string): Promise<void> {
  await db.insert(learnerProfiles).values({ userId }).onConflictDoNothing();
  await db.insert(userRoles).values({ userId, role: 'learner' }).onConflictDoNothing();
}

/** Grant super_admin to configured bootstrap emails that already have accounts. */
export async function applyBootstrapAdmins(db: Db, emails: string[]): Promise<string[]> {
  if (emails.length === 0) return [];
  const found = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(sql`lower(${users.email})`, emails));
  for (const u of found) {
    await db
      .insert(userRoles)
      .values({ userId: u.id, role: 'super_admin', grantedBy: 'bootstrap' })
      .onConflictDoNothing();
  }
  return found.map((u) => u.email);
}

export async function hasRole(db: Db, userId: string, role: Role): Promise<boolean> {
  const r = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
  return r.length > 0;
}
