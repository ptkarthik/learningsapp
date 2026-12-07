/**
 * Content CLI.
 *   pnpm content:import [--dir content] [--as editor@example.com]
 *   pnpm content:check-links
 * With a pglite: DATABASE_URL, stop the API first (PGlite allows one process per data directory).
 */
import { resolve } from 'node:path';
import { createDb, runMigrations, sql, users } from '@devskill/db';
import { importContent } from '../content/importer.js';
import { checkLinks } from '../content/link-checker.js';

const [command, ...rest] = process.argv.slice(2);
const flag = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};

const handle = await createDb(process.env.DATABASE_URL ?? 'pglite:./.data/pglite');
try {
  await runMigrations(handle);
  if (command === 'import') {
    // Default content directory is the repository's content/ folder (two levels up from apps/api).
    const dir = resolve(flag('dir') ?? '../../content');
    let importedBy: string | null = null;
    const as = flag('as');
    if (as) {
      const [u] = await handle.db
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.email}) = ${as.toLowerCase()}`);
      if (!u) throw new Error(`No user with email ${as}`);
      importedBy = u.id;
    }
    const report = await importContent(handle.db, dir, { importedBy, log: (m) => console.log(m) });
    console.log(
      `Imported ${report.categories} categories, ${report.technologies} technologies, ${report.languages} languages, ${report.concepts.length} concepts.`,
    );
    for (const w of report.warnings) console.warn(`warning: ${w}`);
    console.log(
      'New revisions are in the review queue (/admin/content/review); nothing was published automatically.',
    );
  } else if (command === 'check-links') {
    const results = await checkLinks(handle.db);
    for (const r of results) console.log(`${r.ok ? 'ok ' : 'BAD'} ${r.status} ${r.url}`);
    const bad = results.filter((r) => !r.ok).length;
    console.log(`${results.length} checked, ${bad} broken`);
    if (bad) process.exitCode = 2;
  } else {
    console.error('Usage: content <import [--dir path] [--as email] | check-links>');
    process.exitCode = 1;
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await handle.close();
}
