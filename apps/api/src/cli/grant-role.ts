/**
 * Grant a role to an existing user by email.
 *   pnpm admin:grant you@example.com super_admin
 * With a pglite: DATABASE_URL, stop the API first (PGlite allows one process per data directory).
 */
import { ROLES, type Role } from '@devskill/shared';
import { auditLog, createDb, runMigrations, sql, userRoles, users } from '@devskill/db';

const [email, role] = process.argv.slice(2);
if (!email || !role || !(ROLES as readonly string[]).includes(role)) {
  console.error(`Usage: grant-role <email> <${ROLES.join('|')}>`);
  process.exit(1);
}
const handle = await createDb(process.env.DATABASE_URL ?? 'pglite:./.data/pglite');
try {
  await runMigrations(handle);
  const [u] = await handle.db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`);
  if (!u) {
    console.error(`No user with email ${email}. Sign up first.`);
    process.exitCode = 1;
  } else {
    await handle.db
      .insert(userRoles)
      .values({ userId: u.id, role: role as Role, grantedBy: 'cli' })
      .onConflictDoNothing();
    await handle.db.insert(auditLog).values({
      actorId: null,
      action: 'role.granted',
      entityType: 'user',
      entityId: u.id,
      diff: { role, via: 'cli' },
    });
    console.log(`Granted ${role} to ${u.email}`);
  }
} finally {
  await handle.close();
}
