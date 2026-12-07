import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  categories,
  conceptPrerequisites,
  conceptReferences,
  concepts,
  conceptTechnologies,
  contentRevisions,
  desc,
  eq,
  implementations,
  inArray,
  learningObjectives,
  programmingLanguages,
  references,
  sections,
  sql,
  technologies,
  users,
  type Db,
} from '@devskill/db';
import {
  OPEN_STATUSES,
  levelLabel,
  sectionKindIndex,
  sectionLabel,
  transition,
  type ConceptEditorDto,
  type ConceptListItemDto,
  type ContentStatus,
  type ImplementationBody,
  type ReviewAction,
  type ReviewQueueItemDto,
  type RevisionDto,
  type SectionBody,
  type SectionKind,
  type SkillLevel,
  type TechKind,
  type TechnologyAdminDto,
  type conceptInputSchema,
  type conceptUpdateSchema,
  type categoryInputSchema,
  type technologyInputSchema,
  type technologyUpdateSchema,
} from '@devskill/shared';
import type { z } from 'zod';
import { DB } from '../database/tokens.js';
import { ProblemException } from '../common/problem.js';
import { AuditService } from '../common/audit.service.js';
import type { RequestUser } from '../common/decorators.js';
import { revisionMeta } from '../catalogue/catalogue.service.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type RevisionRow = typeof contentRevisions.$inferSelect;
type EntityType = 'section' | 'implementation';

/** Who is creating a revision. Imports of AI-written content use authorKind 'ai' with no human author. */
export interface RevisionAuthor {
  userId: string | null;
  authorKind: 'human' | 'ai';
  aiModel?: string | null;
  aiPromptVersion?: string | null;
  /** Initial status: 'draft' for editor saves; imports use 'ai_generated' or 'in_review'. */
  status: Extract<ContentStatus, 'draft' | 'ai_generated' | 'in_review'>;
}

const notFound = (what: string) => new ProblemException(404, 'not_found', `${what} not found`);
const conflict = (code: string, title: string) => new ProblemException(409, code, title);
const invalid = (code: string, title: string, detail?: string) =>
  new ProblemException(422, code, title, detail);

/** Stable JSON for change detection (key order independent). */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v as object)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v);
}

@Injectable()
export class ContentService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  // ---------------- categories & technologies ----------------
  async listCategories() {
    return this.db
      .select({
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        sort: categories.sort,
      })
      .from(categories)
      .orderBy(asc(categories.sort), asc(categories.name));
  }

  async createCategory(actor: RequestUser, input: z.infer<typeof categoryInputSchema>, ip?: string) {
    const [exists] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, input.slug));
    if (exists) throw conflict('slug_taken', 'A category with this slug already exists');
    const [row] = await this.db.insert(categories).values(input).returning();
    await this.audit.record({
      actorId: actor.id,
      action: 'category.created',
      entityType: 'category',
      entityId: row!.id,
      diff: input,
      ip,
    });
    return { slug: row!.slug, name: row!.name, description: row!.description, sort: row!.sort };
  }

  private async categoryId(slug: string): Promise<string> {
    const [c] = await this.db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug));
    if (!c) throw invalid('unknown_category', `Unknown category "${slug}"`);
    return c.id;
  }

  async listTechnologies(): Promise<TechnologyAdminDto[]> {
    const rows = await this.db
      .select({
        t: technologies,
        c: { slug: categories.slug, name: categories.name },
        n: sql<number>`(select count(*)::int from concept_technologies ct where ct.technology_id = ${technologies.id})`,
      })
      .from(technologies)
      .innerJoin(categories, eq(categories.id, technologies.categoryId))
      .orderBy(asc(categories.sort), asc(technologies.sort), asc(technologies.name));
    return rows.map(({ t, c, n }) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      kind: t.kind as TechKind,
      status: t.status as 'draft' | 'published',
      category: c,
      summary: t.summary,
      homepageUrl: t.homepageUrl,
      docsUrl: t.docsUrl,
      currentVersion: t.currentVersion,
      sort: t.sort,
      conceptCount: n,
    }));
  }

  async createTechnology(actor: RequestUser, input: z.infer<typeof technologyInputSchema>, ip?: string) {
    const [exists] = await this.db
      .select({ id: technologies.id })
      .from(technologies)
      .where(eq(technologies.slug, input.slug));
    if (exists) throw conflict('slug_taken', 'A technology with this slug already exists');
    const { categorySlug, ...rest } = input;
    const [row] = await this.db
      .insert(technologies)
      .values({ ...rest, categoryId: await this.categoryId(categorySlug) })
      .returning({ id: technologies.id });
    await this.audit.record({
      actorId: actor.id,
      action: 'technology.created',
      entityType: 'technology',
      entityId: row!.id,
      diff: input,
      ip,
    });
    return (await this.listTechnologies()).find((t) => t.id === row!.id)!;
  }

  async updateTechnology(
    actor: RequestUser,
    slug: string,
    patch: z.infer<typeof technologyUpdateSchema>,
    ip?: string,
  ) {
    const [t] = await this.db.select().from(technologies).where(eq(technologies.slug, slug));
    if (!t) throw notFound('Technology');
    if (patch.slug && patch.slug !== slug) {
      const [taken] = await this.db
        .select({ id: technologies.id })
        .from(technologies)
        .where(eq(technologies.slug, patch.slug));
      if (taken) throw conflict('slug_taken', 'A technology with this slug already exists');
    }
    const { categorySlug, ...rest } = patch;
    const values: Partial<typeof technologies.$inferInsert> = { ...rest, updatedAt: new Date() };
    if (categorySlug) values.categoryId = await this.categoryId(categorySlug);
    await this.db.update(technologies).set(values).where(eq(technologies.id, t.id));
    await this.audit.record({
      actorId: actor.id,
      action: patch.status && patch.status !== t.status ? `technology.${patch.status}` : 'technology.updated',
      entityType: 'technology',
      entityId: t.id,
      diff: patch,
      ip,
    });
    return (await this.listTechnologies()).find((x) => x.id === t.id)!;
  }

  // ---------------- concepts ----------------
  async listConcepts(): Promise<ConceptListItemDto[]> {
    const rows = await this.db.select().from(concepts).orderBy(desc(concepts.updatedAt));
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [techs, secs] = await Promise.all([
      this.db
        .select({ conceptId: conceptTechnologies.conceptId, slug: technologies.slug })
        .from(conceptTechnologies)
        .innerJoin(technologies, eq(technologies.id, conceptTechnologies.technologyId))
        .where(inArray(conceptTechnologies.conceptId, ids))
        .orderBy(asc(conceptTechnologies.sort)),
      this.db
        .select({
          conceptId: sections.conceptId,
          published: sections.publishedRevisionId,
          openStatus: contentRevisions.status,
        })
        .from(sections)
        .leftJoin(contentRevisions, eq(contentRevisions.id, sections.openRevisionId))
        .where(inArray(sections.conceptId, ids)),
    ]);
    return rows.map((c) => {
      const mine = secs.filter((s) => s.conceptId === c.id);
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        status: c.status as ContentStatus,
        technologies: techs.filter((t) => t.conceptId === c.id).map((t) => t.slug),
        sectionCounts: {
          published: mine.filter((s) => s.published).length,
          pending: mine.filter((s) => s.openStatus && s.openStatus !== 'draft').length,
          draft: mine.filter((s) => s.openStatus === 'draft').length,
        },
        updatedAt: c.updatedAt.toISOString(),
      };
    });
  }

  private async conceptBySlug(slug: string) {
    const [c] = await this.db.select().from(concepts).where(eq(concepts.slug, slug));
    if (!c) throw notFound('Concept');
    return c;
  }

  private async technologyIds(slugs: string[]): Promise<string[]> {
    const rows = await this.db
      .select({ id: technologies.id, slug: technologies.slug })
      .from(technologies)
      .where(inArray(technologies.slug, slugs));
    const missing = slugs.filter((s) => !rows.some((r) => r.slug === s));
    if (missing.length) throw invalid('unknown_technology', `Unknown technology: ${missing.join(', ')}`);
    return slugs.map((s) => rows.find((r) => r.slug === s)!.id);
  }

  async createConcept(actor: RequestUser | null, input: z.infer<typeof conceptInputSchema>, ip?: string) {
    const [exists] = await this.db
      .select({ id: concepts.id })
      .from(concepts)
      .where(eq(concepts.slug, input.slug));
    if (exists) throw conflict('slug_taken', 'A concept with this slug already exists');
    const techIds = await this.technologyIds([...new Set(input.technologies)]);
    const id = await this.db.transaction(async (tx) => {
      const { technologies: _t, ...rest } = input;
      const [row] = await tx.insert(concepts).values(rest).returning({ id: concepts.id });
      await tx.insert(conceptTechnologies).values(
        techIds.map((technologyId, i) => ({
          conceptId: row!.id,
          technologyId,
          isPrimary: i === 0,
          sort: i,
        })),
      );
      return row!.id;
    });
    await this.audit.record({
      actorId: actor?.id ?? null,
      action: 'concept.created',
      entityType: 'concept',
      entityId: id,
      diff: input,
      ip,
    });
    return { id, slug: input.slug };
  }

  async updateConcept(
    actor: RequestUser | null,
    slug: string,
    patch: z.infer<typeof conceptUpdateSchema>,
    ip?: string,
  ) {
    const c = await this.conceptBySlug(slug);
    if (patch.slug && patch.slug !== slug) {
      const [taken] = await this.db
        .select({ id: concepts.id })
        .from(concepts)
        .where(eq(concepts.slug, patch.slug));
      if (taken) throw conflict('slug_taken', 'A concept with this slug already exists');
    }
    const techIds = patch.technologies ? await this.technologyIds([...new Set(patch.technologies)]) : null;
    let prereqs: { id: string; strength: string }[] | null = null;
    if (patch.prerequisites) {
      const slugs = patch.prerequisites.map((p) => p.slug);
      if (slugs.includes(c.slug))
        throw invalid('self_prerequisite', 'A concept cannot be its own prerequisite');
      const rows = slugs.length
        ? await this.db
            .select({ id: concepts.id, slug: concepts.slug })
            .from(concepts)
            .where(inArray(concepts.slug, slugs))
        : [];
      const missing = slugs.filter((s) => !rows.some((r) => r.slug === s));
      if (missing.length) throw invalid('unknown_concept', `Unknown prerequisite: ${missing.join(', ')}`);
      prereqs = patch.prerequisites.map((p) => ({
        id: rows.find((r) => r.slug === p.slug)!.id,
        strength: p.strength,
      }));
      await this.assertNoCycle(
        c.id,
        prereqs.map((p) => p.id),
      );
    }
    const { technologies: _t, prerequisites: _p, objectives, references: refs, ...meta } = patch;
    await this.db.transaction(async (tx) => {
      await tx
        .update(concepts)
        .set({ ...meta, updatedAt: new Date() })
        .where(eq(concepts.id, c.id));
      if (techIds) {
        await tx.delete(conceptTechnologies).where(eq(conceptTechnologies.conceptId, c.id));
        await tx.insert(conceptTechnologies).values(
          techIds.map((technologyId, i) => ({
            conceptId: c.id,
            technologyId,
            isPrimary: i === 0,
            sort: i,
          })),
        );
      }
      if (prereqs) {
        await tx.delete(conceptPrerequisites).where(eq(conceptPrerequisites.conceptId, c.id));
        if (prereqs.length)
          await tx
            .insert(conceptPrerequisites)
            .values(prereqs.map((p) => ({ conceptId: c.id, prerequisiteId: p.id, strength: p.strength })));
      }
      if (objectives) {
        await tx.delete(learningObjectives).where(eq(learningObjectives.conceptId, c.id));
        if (objectives.length)
          await tx
            .insert(learningObjectives)
            .values(objectives.map((o, i) => ({ conceptId: c.id, level: o.level, text: o.text, sort: i })));
      }
      if (refs) {
        await tx.delete(conceptReferences).where(eq(conceptReferences.conceptId, c.id));
        for (const [i, r] of refs.entries()) {
          const [ref] = await tx
            .insert(references)
            .values({ url: r.url, title: r.title, publisher: r.publisher ?? null, isOfficial: r.isOfficial })
            .onConflictDoUpdate({
              target: references.url,
              set: { title: r.title, publisher: r.publisher ?? null, isOfficial: r.isOfficial },
            })
            .returning({ id: references.id });
          await tx.insert(conceptReferences).values({ conceptId: c.id, referenceId: ref!.id, sort: i });
        }
      }
    });
    await this.audit.record({
      actorId: actor?.id ?? null,
      action: 'concept.updated',
      entityType: 'concept',
      entityId: c.id,
      diff: patch,
      ip,
    });
    return this.editor(patch.slug ?? slug);
  }

  /** Reject prerequisite edges that would make the graph cyclic. */
  private async assertNoCycle(conceptId: string, prereqIds: string[]) {
    const edges = await this.db.select().from(conceptPrerequisites);
    const next = new Map<string, string[]>();
    for (const e of edges)
      if (e.conceptId !== conceptId)
        next.set(e.conceptId, [...(next.get(e.conceptId) ?? []), e.prerequisiteId]);
    const stack = [...prereqIds];
    const seen = new Set<string>();
    while (stack.length) {
      const id = stack.pop()!;
      if (id === conceptId) throw invalid('prerequisite_cycle', 'These prerequisites would create a cycle');
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(next.get(id) ?? []));
    }
  }

  async setConceptStatus(actor: RequestUser, slug: string, status: 'published' | 'draft', ip?: string) {
    const c = await this.conceptBySlug(slug);
    if (status === 'published') {
      const [{ n }] = (await this.db
        .select({ n: sql<number>`count(*)::int` })
        .from(sections)
        .where(and(eq(sections.conceptId, c.id), sql`${sections.publishedRevisionId} is not null`))) as [
        { n: number },
      ];
      if (n === 0)
        throw conflict(
          'nothing_published',
          'Publish at least one reviewed section before publishing the concept',
        );
    }
    await this.db.update(concepts).set({ status, updatedAt: new Date() }).where(eq(concepts.id, c.id));
    await this.audit.record({
      actorId: actor.id,
      action: status === 'published' ? 'concept.published' : 'concept.unpublished',
      entityType: 'concept',
      entityId: c.id,
      ip,
    });
    return this.editor(slug);
  }

  async editor(slug: string): Promise<ConceptEditorDto> {
    const c = await this.conceptBySlug(slug);
    const [techs, prereqs, objectives, refs, secs, impls] = await Promise.all([
      this.db
        .select({ slug: technologies.slug })
        .from(conceptTechnologies)
        .innerJoin(technologies, eq(technologies.id, conceptTechnologies.technologyId))
        .where(eq(conceptTechnologies.conceptId, c.id))
        .orderBy(asc(conceptTechnologies.sort)),
      this.db
        .select({ slug: concepts.slug, strength: conceptPrerequisites.strength })
        .from(conceptPrerequisites)
        .innerJoin(concepts, eq(concepts.id, conceptPrerequisites.prerequisiteId))
        .where(eq(conceptPrerequisites.conceptId, c.id)),
      this.db
        .select({ level: learningObjectives.level, text: learningObjectives.text })
        .from(learningObjectives)
        .where(eq(learningObjectives.conceptId, c.id))
        .orderBy(asc(learningObjectives.sort)),
      this.db
        .select({
          url: references.url,
          title: references.title,
          publisher: references.publisher,
          isOfficial: references.isOfficial,
          lastStatus: references.lastStatus,
          lastCheckedAt: references.lastCheckedAt,
        })
        .from(conceptReferences)
        .innerJoin(references, eq(references.id, conceptReferences.referenceId))
        .where(eq(conceptReferences.conceptId, c.id))
        .orderBy(asc(conceptReferences.sort)),
      this.db.select().from(sections).where(eq(sections.conceptId, c.id)),
      this.db
        .select({ impl: implementations, lang: programmingLanguages.slug })
        .from(implementations)
        .innerJoin(programmingLanguages, eq(programmingLanguages.id, implementations.languageId))
        .where(eq(implementations.conceptId, c.id)),
    ]);
    const revIds = [...secs, ...impls.map((i) => i.impl)]
      .flatMap((s) => [s.publishedRevisionId, s.openRevisionId])
      .filter((x): x is string => !!x);
    const revs = revIds.length
      ? await this.db.select().from(contentRevisions).where(inArray(contentRevisions.id, revIds))
      : [];
    const byId = new Map(revs.map((r) => [r.id, r]));
    const slot = (s: { id: string; publishedRevisionId: string | null; openRevisionId: string | null }) => {
      const p = s.publishedRevisionId ? byId.get(s.publishedRevisionId) : undefined;
      const o = s.openRevisionId ? byId.get(s.openRevisionId) : undefined;
      return {
        entityId: s.id,
        published: p ? revisionMeta(p) : null,
        open: o ? { ...revisionMeta(o), reviewNotes: o.reviewNotes } : null,
      };
    };
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      baseDifficulty: c.baseDifficulty as SkillLevel,
      estMinutes: c.estMinutes,
      techVersionNote: c.techVersionNote,
      status: c.status as ContentStatus,
      technologies: techs.map((t) => t.slug),
      prerequisites: prereqs as ConceptEditorDto['prerequisites'],
      objectives: objectives as ConceptEditorDto['objectives'],
      references: refs.map((r) => ({ ...r, lastCheckedAt: r.lastCheckedAt?.toISOString() ?? null })),
      sections: secs
        .map((s) => ({
          ...slot(s),
          level: s.level as SkillLevel,
          kind: s.kind as SectionKind,
          notApplicableReason: s.notApplicableReason,
        }))
        .sort((a, b) => sectionKindIndex(a.kind) - sectionKindIndex(b.kind)),
      implementations: impls.map(({ impl, lang }) => ({ ...slot(impl), language: lang, role: impl.role })),
    };
  }

  // ---------------- revisions ----------------
  /**
   * Store new content for a slot. An editable draft by the same human author is updated in place;
   * otherwise a new version is created and any older open revision is marked superseded.
   * Returns null when the content is identical to the current open/published revision (idempotent imports).
   */
  private async writeRevision(
    tx: Tx,
    entityType: EntityType,
    entity: {
      id: string;
      conceptId: string;
      openRevisionId: string | null;
      publishedRevisionId: string | null;
    },
    body: SectionBody | ImplementationBody,
    author: RevisionAuthor,
  ): Promise<RevisionRow | null> {
    const latestId = entity.openRevisionId ?? entity.publishedRevisionId;
    const latest = latestId
      ? (await tx.select().from(contentRevisions).where(eq(contentRevisions.id, latestId)))[0]
      : undefined;
    if (latest && stableJson(latest.body) === stableJson(body)) return null;

    const open = entity.openRevisionId ? latest : undefined;
    if (
      open &&
      open.status === 'draft' &&
      author.status === 'draft' &&
      open.authorId &&
      open.authorId === author.userId
    ) {
      const [row] = await tx
        .update(contentRevisions)
        .set({ body, updatedAt: new Date() })
        .where(eq(contentRevisions.id, open.id))
        .returning();
      return row!;
    }
    if (open)
      await tx
        .update(contentRevisions)
        .set({ status: 'deprecated', updatedAt: new Date() })
        .where(eq(contentRevisions.id, open.id));
    const [{ v }] = (await tx
      .select({ v: sql<number>`coalesce(max(${contentRevisions.version}), 0)::int` })
      .from(contentRevisions)
      .where(and(eq(contentRevisions.entityType, entityType), eq(contentRevisions.entityId, entity.id)))) as [
      { v: number },
    ];
    const [row] = await tx
      .insert(contentRevisions)
      .values({
        entityType,
        entityId: entity.id,
        conceptId: entity.conceptId,
        version: v + 1,
        body,
        status: author.status,
        authorKind: author.authorKind,
        authorId: author.authorKind === 'human' ? author.userId : null,
        submittedBy: author.userId,
        aiModel: author.aiModel ?? null,
        aiPromptVersion: author.aiPromptVersion ?? null,
        checks: { schema: 'passed', executed: false },
      })
      .returning();
    const table = entityType === 'section' ? sections : implementations;
    await tx.update(table).set({ openRevisionId: row!.id }).where(eq(table.id, entity.id));
    return row!;
  }

  async saveSection(
    author: RevisionAuthor,
    slug: string,
    level: SkillLevel,
    kind: SectionKind,
    input: { body?: SectionBody; notApplicableReason?: string },
    ip?: string,
  ) {
    const c = await this.conceptBySlug(slug);
    const result = await this.db.transaction(async (tx) => {
      let [s] = await tx
        .select()
        .from(sections)
        .where(and(eq(sections.conceptId, c.id), eq(sections.level, level), eq(sections.kind, kind)));
      if (!s) {
        [s] = await tx
          .insert(sections)
          .values({ conceptId: c.id, level, kind, sort: sectionKindIndex(kind) })
          .returning();
      }
      if (input.notApplicableReason) {
        await tx
          .update(sections)
          .set({ notApplicableReason: input.notApplicableReason })
          .where(eq(sections.id, s!.id));
        return { sectionId: s!.id, revision: null };
      }
      if (s!.notApplicableReason)
        await tx.update(sections).set({ notApplicableReason: null }).where(eq(sections.id, s!.id));
      const revision = await this.writeRevision(tx, 'section', s!, input.body!, author);
      return { sectionId: s!.id, revision };
    });
    await tx_touch(this.db, c.id);
    if (result.revision || input.notApplicableReason)
      await this.audit.record({
        actorId: author.userId,
        action: input.notApplicableReason ? 'section.marked_not_applicable' : 'section.saved',
        entityType: 'section',
        entityId: result.sectionId,
        diff: {
          concept: slug,
          level,
          kind,
          version: result.revision?.version,
          status: result.revision?.status,
        },
        ip,
      });
    return {
      changed: !!result.revision || !!input.notApplicableReason,
      revision: result.revision ? revisionMeta(result.revision) : null,
    };
  }

  async saveImplementation(
    author: RevisionAuthor,
    slug: string,
    language: string,
    role: string,
    body: ImplementationBody,
    ip?: string,
  ) {
    const c = await this.conceptBySlug(slug);
    const [lang] = await this.db
      .select()
      .from(programmingLanguages)
      .where(eq(programmingLanguages.slug, language));
    if (!lang) throw invalid('unknown_language', `Unknown language "${language}"`);
    const result = await this.db.transaction(async (tx) => {
      let [impl] = await tx
        .select()
        .from(implementations)
        .where(
          and(
            eq(implementations.conceptId, c.id),
            eq(implementations.languageId, lang.id),
            eq(implementations.role, role),
          ),
        );
      if (!impl)
        [impl] = await tx
          .insert(implementations)
          .values({ conceptId: c.id, languageId: lang.id, role })
          .returning();
      return {
        implId: impl!.id,
        revision: await this.writeRevision(tx, 'implementation', impl!, body, author),
      };
    });
    await tx_touch(this.db, c.id);
    if (result.revision)
      await this.audit.record({
        actorId: author.userId,
        action: 'implementation.saved',
        entityType: 'implementation',
        entityId: result.implId,
        diff: {
          concept: slug,
          language,
          role,
          version: result.revision.version,
          status: result.revision.status,
        },
        ip,
      });
    return { changed: !!result.revision, revision: result.revision ? revisionMeta(result.revision) : null };
  }

  private async slotOf(rev: RevisionRow) {
    if (rev.entityType === 'section') {
      const [s] = await this.db.select().from(sections).where(eq(sections.id, rev.entityId));
      return {
        table: sections,
        entity: s!,
        slot: { level: s!.level as SkillLevel, kind: s!.kind as SectionKind },
      };
    }
    const [row] = await this.db
      .select({ impl: implementations, lang: programmingLanguages.slug })
      .from(implementations)
      .innerJoin(programmingLanguages, eq(programmingLanguages.id, implementations.languageId))
      .where(eq(implementations.id, rev.entityId));
    return { table: implementations, entity: row!.impl, slot: { language: row!.lang, role: row!.impl.role } };
  }

  async getRevision(id: string): Promise<RevisionDto> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Revision');
    const [row] = await this.db
      .select({
        r: contentRevisions,
        concept: { id: concepts.id, slug: concepts.slug, title: concepts.title },
        authorName: users.name,
      })
      .from(contentRevisions)
      .innerJoin(concepts, eq(concepts.id, contentRevisions.conceptId))
      .leftJoin(users, eq(users.id, contentRevisions.authorId))
      .where(eq(contentRevisions.id, id));
    if (!row) throw notFound('Revision');
    const { entity, slot } = await this.slotOf(row.r);
    let publishedBody = null;
    if (entity.publishedRevisionId && entity.publishedRevisionId !== row.r.id) {
      const [p] = await this.db
        .select({ body: contentRevisions.body })
        .from(contentRevisions)
        .where(eq(contentRevisions.id, entity.publishedRevisionId));
      publishedBody = (p?.body ?? null) as RevisionDto['publishedBody'];
    }
    let reviewedByName: string | null = null;
    if (row.r.reviewedBy) {
      const [u] = await this.db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, row.r.reviewedBy));
      reviewedByName = u?.name ?? null;
    }
    return {
      ...revisionMeta(row.r),
      entityType: row.r.entityType as EntityType,
      entityId: row.r.entityId,
      concept: row.concept,
      slot,
      body: row.r.body as RevisionDto['body'],
      publishedBody,
      authorId: row.r.authorId,
      authorName: row.authorName ?? null,
      reviewedByName,
      reviewNotes: row.r.reviewNotes,
      createdAt: row.r.createdAt.toISOString(),
    };
  }

  async act(
    actor: RequestUser,
    id: string,
    action: ReviewAction,
    notes: string | undefined,
    ip?: string,
  ): Promise<RevisionDto> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Revision');
    const [rev] = await this.db.select().from(contentRevisions).where(eq(contentRevisions.id, id));
    if (!rev) throw notFound('Revision');
    const t = transition(rev, action, actor);
    if (!t.ok) throw new ProblemException(t.reason === 'invalid_state' ? 409 : 403, t.reason, t.message);
    const now = new Date();
    const { table, entity } = await this.slotOf(rev);
    await this.db.transaction(async (tx) => {
      if (action === 'publish') {
        if (entity.publishedRevisionId)
          await tx
            .update(contentRevisions)
            .set({ status: 'deprecated', updatedAt: now })
            .where(eq(contentRevisions.id, entity.publishedRevisionId));
        await tx
          .update(contentRevisions)
          .set({ status: 'published', publishedAt: now, updatedAt: now })
          .where(eq(contentRevisions.id, rev.id));
        await tx
          .update(table)
          .set({ publishedRevisionId: rev.id, openRevisionId: null })
          .where(eq(table.id, entity.id));
        await tx
          .update(concepts)
          .set({
            lastReviewedAt: sql`greatest(${concepts.lastReviewedAt}, ${rev.reviewedAt ?? now})`,
            updatedAt: now,
          })
          .where(eq(concepts.id, rev.conceptId));
      } else {
        const reviewFields =
          action === 'approve' || action === 'request_changes'
            ? { reviewedBy: actor.id, reviewedAt: now, reviewNotes: notes ?? null }
            : {};
        await tx
          .update(contentRevisions)
          .set({ status: t.to, updatedAt: now, ...reviewFields })
          .where(eq(contentRevisions.id, rev.id));
      }
    });
    await this.audit.record({
      actorId: actor.id,
      action: `revision.${action}`,
      entityType: rev.entityType,
      entityId: rev.entityId,
      diff: { revisionId: rev.id, version: rev.version, from: rev.status, to: t.to, notes },
      ip,
    });
    return this.getRevision(id);
  }

  /** Publish every approved revision of a concept (each was reviewed individually). */
  async publishApproved(actor: RequestUser, slug: string, ip?: string) {
    const c = await this.conceptBySlug(slug);
    const ready = await this.db
      .select({ id: contentRevisions.id })
      .from(contentRevisions)
      .where(and(eq(contentRevisions.conceptId, c.id), eq(contentRevisions.status, 'verified')));
    for (const r of ready) await this.act(actor, r.id, 'publish', undefined, ip);
    return { published: ready.length };
  }

  async reviewQueue(): Promise<ReviewQueueItemDto[]> {
    const rows = await this.db
      .select({
        r: contentRevisions,
        concept: { slug: concepts.slug, title: concepts.title },
        authorName: users.name,
        level: sections.level,
        kind: sections.kind,
        role: implementations.role,
        lang: programmingLanguages.name,
      })
      .from(contentRevisions)
      .innerJoin(concepts, eq(concepts.id, contentRevisions.conceptId))
      .leftJoin(users, eq(users.id, contentRevisions.authorId))
      .leftJoin(
        sections,
        and(eq(contentRevisions.entityType, 'section'), eq(sections.id, contentRevisions.entityId)),
      )
      .leftJoin(
        implementations,
        and(
          eq(contentRevisions.entityType, 'implementation'),
          eq(implementations.id, contentRevisions.entityId),
        ),
      )
      .leftJoin(programmingLanguages, eq(programmingLanguages.id, implementations.languageId))
      .where(inArray(contentRevisions.status, OPEN_STATUSES.filter((s) => s !== 'draft') as ContentStatus[]))
      .orderBy(asc(concepts.title), asc(contentRevisions.createdAt));
    return rows
      .map((x) => ({
        revisionId: x.r.id,
        status: x.r.status as ContentStatus,
        entityType: x.r.entityType as EntityType,
        concept: x.concept,
        slotLabel:
          x.r.entityType === 'section'
            ? `${levelLabel(x.level as SkillLevel)} · ${sectionLabel(x.kind as SectionKind)}`
            : `${x.lang} · ${x.role} implementation`,
        authorKind: x.r.authorKind as 'human' | 'ai',
        authorName: x.authorName ?? null,
        createdAt: x.r.createdAt.toISOString(),
        _order:
          x.r.entityType === 'section'
            ? `${['beginner', 'intermediate', 'advanced', 'expert'].indexOf(x.level!)}-${String(sectionKindIndex(x.kind as SectionKind)).padStart(2, '0')}`
            : `9-${x.lang}`,
      }))
      .sort((a, b) => (a.concept.title === b.concept.title ? a._order.localeCompare(b._order) : 0))
      .map(({ _order, ...rest }) => rest);
  }
}

async function tx_touch(db: Db, conceptId: string) {
  await db.update(concepts).set({ updatedAt: new Date() }).where(eq(concepts.id, conceptId));
}
