/**
 * Content import: `content/catalogue.yaml` + `content/concepts/*.yaml` → database.
 * Idempotent: rows are upserted by slug and a new revision is created only when a section or
 * implementation body actually changed. Imported revisions are never published automatically —
 * they enter the review queue as "AI draft" (provenance ai) or "In review" (provenance human).
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { categories, concepts, eq, programmingLanguages, technologies, type Db } from '@devskill/db';
import {
  SECTION_KIND_VALUES,
  SKILL_LEVELS,
  TECH_KINDS,
  categoryInputSchema,
  implementationBodySchema,
  referenceInputSchema,
  sectionBodySchema,
  slugSchema,
  technologyInputSchema,
} from '@devskill/shared';
import { AuditService } from '../common/audit.service.js';
import { ContentService, type RevisionAuthor } from './content.service.js';

const catalogueFileSchema = z.object({
  categories: z.array(categoryInputSchema).default([]),
  technologies: z
    .array(technologyInputSchema.extend({ status: z.enum(['draft', 'published']).default('draft') }))
    .default([]),
  languages: z
    .array(
      z.object({
        slug: slugSchema,
        name: z.string().min(1),
        monacoId: z.string().min(1),
        fileExt: z.string().min(1),
        sort: z.number().int().default(0),
      }),
    )
    .default([]),
});

export const conceptFileSchema = z.object({
  slug: slugSchema,
  title: z.string().min(1).max(120),
  summary: z.string().max(600).optional(),
  baseDifficulty: z.enum(SKILL_LEVELS),
  estMinutes: z.number().int().min(1).max(600).optional(),
  techVersionNote: z.string().max(200).optional(),
  technologies: z.array(slugSchema).min(1),
  provenance: z.object({
    authorKind: z.enum(['human', 'ai']),
    model: z.string().optional(),
    promptVersion: z.string().optional(),
  }),
  prerequisites: z
    .array(z.object({ slug: slugSchema, strength: z.enum(['required', 'recommended']).default('required') }))
    .default([]),
  objectives: z.partialRecord(z.enum(SKILL_LEVELS), z.array(z.string().min(1).max(300))).default({}),
  references: z.array(referenceInputSchema).default([]),
  levels: z.partialRecord(
    z.enum(SKILL_LEVELS),
    z.partialRecord(z.enum(SECTION_KIND_VALUES), sectionBodySchema),
  ),
  implementations: z
    .array(
      z.object({
        language: slugSchema,
        role: slugSchema.default('reference'),
        body: implementationBodySchema,
      }),
    )
    .default([]),
});
export type ConceptFile = z.infer<typeof conceptFileSchema>;

export interface ImportReport {
  categories: number;
  technologies: number;
  languages: number;
  concepts: { slug: string; created: boolean; revisionsCreated: number }[];
  warnings: string[];
}

function formatZod(file: string, err: z.ZodError): Error {
  const lines = err.issues.slice(0, 20).map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
  return new Error(`${file} is invalid:\n${lines.join('\n')}`);
}

async function readYaml<T>(file: string, schema: z.ZodType<T>): Promise<T> {
  const raw = parse(await readFile(file, 'utf8'));
  const r = schema.safeParse(raw);
  if (!r.success) throw formatZod(file, r.error);
  return r.data;
}

export async function importContent(
  db: Db,
  dir: string,
  opts: { importedBy?: string | null; log?: (m: string) => void } = {},
): Promise<ImportReport> {
  const log = opts.log ?? (() => undefined);
  const service = new ContentService(db, new AuditService(db));
  const report: ImportReport = { categories: 0, technologies: 0, languages: 0, concepts: [], warnings: [] };

  // Validate everything before writing anything.
  const catalogue = await readYaml(join(dir, 'catalogue.yaml'), catalogueFileSchema);
  const conceptDir = join(dir, 'concepts');
  const files = (await readdir(conceptDir)).filter((f) => f.endsWith('.yaml')).sort();
  const conceptFiles: ConceptFile[] = [];
  for (const f of files) conceptFiles.push(await readYaml(join(conceptDir, f), conceptFileSchema));

  for (const c of catalogue.categories) {
    await db
      .insert(categories)
      .values(c)
      .onConflictDoUpdate({
        target: categories.slug,
        set: { name: c.name, description: c.description ?? null, sort: c.sort },
      });
    report.categories++;
  }
  for (const l of catalogue.languages) {
    await db
      .insert(programmingLanguages)
      .values(l)
      .onConflictDoUpdate({
        target: programmingLanguages.slug,
        set: { name: l.name, monacoId: l.monacoId, fileExt: l.fileExt, sort: l.sort },
      });
    report.languages++;
  }
  for (const t of catalogue.technologies) {
    if (!(TECH_KINDS as readonly string[]).includes(t.kind))
      throw new Error(`Unknown technology kind ${t.kind}`);
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, t.categorySlug));
    if (!cat) throw new Error(`Technology ${t.slug}: unknown category ${t.categorySlug}`);
    const { categorySlug: _c, status, ...fields } = t;
    // Status is only applied on first import; afterwards publishing is an editorial decision made in the admin UI.
    await db
      .insert(technologies)
      .values({ ...fields, status, categoryId: cat.id })
      .onConflictDoUpdate({
        target: technologies.slug,
        set: { ...fields, categoryId: cat.id, updatedAt: new Date() },
      });
    report.technologies++;
  }

  // Concepts first (so prerequisites between files resolve), then their content.
  const created = new Set<string>();
  for (const cf of conceptFiles) {
    const [existing] = await db.select({ id: concepts.id }).from(concepts).where(eq(concepts.slug, cf.slug));
    if (!existing) {
      await service.createConcept(null, {
        slug: cf.slug,
        title: cf.title,
        summary: cf.summary,
        baseDifficulty: cf.baseDifficulty,
        estMinutes: cf.estMinutes,
        technologies: cf.technologies,
        techVersionNote: cf.techVersionNote,
      });
      created.add(cf.slug);
    }
  }
  const allSlugs = new Set((await db.select({ slug: concepts.slug }).from(concepts)).map((r) => r.slug));

  for (const cf of conceptFiles) {
    const prerequisites = cf.prerequisites.filter((p) => {
      if (allSlugs.has(p.slug)) return true;
      report.warnings.push(`${cf.slug}: prerequisite "${p.slug}" does not exist yet; skipped`);
      return false;
    });
    await service.updateConcept(null, cf.slug, {
      title: cf.title,
      summary: cf.summary,
      baseDifficulty: cf.baseDifficulty,
      estMinutes: cf.estMinutes,
      techVersionNote: cf.techVersionNote,
      technologies: cf.technologies,
      prerequisites,
      objectives: SKILL_LEVELS.flatMap((level) =>
        (cf.objectives[level] ?? []).map((text) => ({ level, text })),
      ),
      references: cf.references,
    });

    const author: RevisionAuthor = {
      userId: opts.importedBy ?? null,
      authorKind: cf.provenance.authorKind,
      aiModel: cf.provenance.model ?? null,
      aiPromptVersion: cf.provenance.promptVersion ?? null,
      status: cf.provenance.authorKind === 'ai' ? 'ai_generated' : 'in_review',
    };
    let revisionsCreated = 0;
    for (const level of SKILL_LEVELS) {
      for (const [kind, body] of Object.entries(cf.levels[level] ?? {})) {
        const r = await service.saveSection(
          author,
          cf.slug,
          level,
          kind as (typeof SECTION_KIND_VALUES)[number],
          { body: body! },
        );
        if (r.changed) revisionsCreated++;
      }
    }
    const roles = new Set(cf.implementations.map((i) => i.role));
    for (const impl of cf.implementations) {
      const r = await service.saveImplementation(author, cf.slug, impl.language, impl.role, impl.body);
      if (r.changed) revisionsCreated++;
    }
    // Warn about code_ref blocks that point to a role with no implementation.
    for (const level of SKILL_LEVELS)
      for (const [kind, body] of Object.entries(cf.levels[level] ?? {}))
        for (const b of body!.blocks)
          if (b.type === 'code_ref' && !roles.has(b.role))
            report.warnings.push(
              `${cf.slug} ${level}/${kind}: code_ref role "${b.role}" has no implementation`,
            );

    report.concepts.push({ slug: cf.slug, created: created.has(cf.slug), revisionsCreated });
    log(`${cf.slug}: ${created.has(cf.slug) ? 'created' : 'updated'}, ${revisionsCreated} new revision(s)`);
  }
  return report;
}
