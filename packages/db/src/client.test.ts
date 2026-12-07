import { describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { createDb, runMigrations } from './client.js';
import { categories, conceptPrerequisites, concepts, technologies, users, userRoles } from './schema.js';

describe('database client (PGlite)', () => {
  it('applies migrations to an empty database and enforces constraints', async () => {
    const h = await createDb('pglite:memory');
    try {
      await runMigrations(h);
      await h.db.insert(users).values({ id: 'u1', name: 'A', email: 'a@example.test' });
      // case-insensitive unique email
      await expect(
        h.db.insert(users).values({ id: 'u2', name: 'B', email: 'A@EXAMPLE.TEST' }),
      ).rejects.toThrow();
      await h.db.insert(userRoles).values({ userId: 'u1', role: 'admin' });
      // FK cascade
      await h.db.delete(users).where(sql`id = 'u1'`);
      const remaining = await h.db.select().from(userRoles);
      expect(remaining).toHaveLength(0);
      // migrations are idempotent
      await runMigrations(h);
    } finally {
      await h.close();
    }
  });

  it('supports full-text + trigram search and curriculum constraints', async () => {
    const h = await createDb('pglite:memory');
    try {
      await runMigrations(h);
      const [cat] = await h.db.insert(categories).values({ slug: 'cs', name: 'CS' }).returning();
      await h.db
        .insert(technologies)
        .values({ slug: 'dsa', name: 'Data Structures', kind: 'concept_area', categoryId: cat!.id });
      const [c] = await h.db
        .insert(concepts)
        .values({
          slug: 'binary-search',
          title: 'Binary Search',
          summary: 'Halving a sorted range',
          baseDifficulty: 'beginner',
        })
        .returning();
      const typo = await h.db.execute(
        sql`select slug from concepts where word_similarity('binry search', title) > 0.3`,
      );
      expect(typo.rows).toEqual([{ slug: 'binary-search' }]);
      const fts = await h.db.execute(
        sql`select slug from concepts where search @@ websearch_to_tsquery('english', 'sorted ranges')`,
      );
      expect(fts.rows).toHaveLength(1);
      await expect(
        h.db.insert(conceptPrerequisites).values({ conceptId: c!.id, prerequisiteId: c!.id }),
      ).rejects.toThrow();
      await expect(
        h.db
          .insert(technologies)
          .values({ slug: 'x', name: 'X', kind: 'tool', categoryId: cat!.id, status: 'live' }),
      ).rejects.toThrow();
    } finally {
      await h.close();
    }
  });

  it('rejects unknown URL schemes', async () => {
    await expect(createDb('mysql://x')).rejects.toThrow(/Unsupported/);
  });
});
