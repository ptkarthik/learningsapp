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
  eq,
  implementations,
  inArray,
  learningObjectives,
  programmingLanguages,
  references,
  sections,
  sql,
  technologies,
  type Db,
} from '@devskill/db';
import {
  SKILL_LEVELS,
  sectionKindIndex,
  type CategoryDto,
  type ConceptSummaryDto,
  type ContentStatus,
  type ImplementationBody,
  type LessonDto,
  type ProgrammingLanguageDto,
  type RevisionMetaDto,
  type SearchResultDto,
  type SectionBody,
  type SectionKind,
  type SkillLevel,
  type TechKind,
  type TechnologyDto,
} from '@devskill/shared';
import { DB } from '../database/tokens.js';
import { ProblemException } from '../common/problem.js';

type RevisionRow = typeof contentRevisions.$inferSelect;

export const revisionMeta = (r: RevisionRow): RevisionMetaDto => ({
  revisionId: r.id,
  version: r.version,
  status: r.status,
  authorKind: r.authorKind as 'human' | 'ai',
  aiModel: r.aiModel,
  reviewedAt: r.reviewedAt?.toISOString() ?? null,
});

const notFound = () => new ProblemException(404, 'not_found', 'Not found');

@Injectable()
export class CatalogueService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Published concept counts per technology. */
  private async conceptCounts(): Promise<Map<string, number>> {
    const rows = await this.db
      .select({ technologyId: conceptTechnologies.technologyId, n: sql<number>`count(*)::int` })
      .from(conceptTechnologies)
      .innerJoin(concepts, eq(concepts.id, conceptTechnologies.conceptId))
      .where(eq(concepts.status, 'published'))
      .groupBy(conceptTechnologies.technologyId);
    return new Map(rows.map((r) => [r.technologyId, r.n]));
  }

  async catalogue(): Promise<CategoryDto[]> {
    const [cats, techs, counts] = await Promise.all([
      this.db.select().from(categories).orderBy(asc(categories.sort), asc(categories.name)),
      this.db
        .select()
        .from(technologies)
        .where(eq(technologies.status, 'published'))
        .orderBy(asc(technologies.sort), asc(technologies.name)),
      this.conceptCounts(),
    ]);
    return cats
      .map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.description,
        technologies: techs
          .filter((t) => t.categoryId === c.id)
          .map((t) => ({
            slug: t.slug,
            name: t.name,
            kind: t.kind as TechKind,
            summary: t.summary,
            conceptCount: counts.get(t.id) ?? 0,
          })),
      }))
      .filter((c) => c.technologies.length > 0);
  }

  async technology(slug: string): Promise<TechnologyDto> {
    const [row] = await this.db
      .select({ t: technologies, c: categories })
      .from(technologies)
      .innerJoin(categories, eq(categories.id, technologies.categoryId))
      .where(and(eq(technologies.slug, slug), eq(technologies.status, 'published')));
    if (!row) throw notFound();
    const list = await this.db
      .select({
        slug: concepts.slug,
        title: concepts.title,
        summary: concepts.summary,
        baseDifficulty: concepts.baseDifficulty,
        estMinutes: concepts.estMinutes,
      })
      .from(conceptTechnologies)
      .innerJoin(concepts, eq(concepts.id, conceptTechnologies.conceptId))
      .where(and(eq(conceptTechnologies.technologyId, row.t.id), eq(concepts.status, 'published')))
      .orderBy(asc(conceptTechnologies.sort), asc(concepts.title));
    return {
      slug: row.t.slug,
      name: row.t.name,
      kind: row.t.kind as TechKind,
      summary: row.t.summary,
      homepageUrl: row.t.homepageUrl,
      docsUrl: row.t.docsUrl,
      currentVersion: row.t.currentVersion,
      category: { slug: row.c.slug, name: row.c.name },
      conceptCount: list.length,
      concepts: list as ConceptSummaryDto[],
    };
  }

  async languages(): Promise<ProgrammingLanguageDto[]> {
    const rows = await this.db.select().from(programmingLanguages).orderBy(asc(programmingLanguages.sort));
    return rows.map((l) => ({ slug: l.slug, name: l.name, fileExt: l.fileExt }));
  }

  /**
   * Assemble a lesson. `published` mode returns only published revisions of a published concept.
   * `preview` mode (authors/reviewers) prefers each slot's open revision so drafts can be checked in context.
   */
  async lesson(slug: string, mode: 'published' | 'preview'): Promise<LessonDto> {
    const [c] = await this.db.select().from(concepts).where(eq(concepts.slug, slug));
    if (!c || (mode === 'published' && c.status !== 'published')) throw notFound();

    const [techRows, prereqRows, objectives, refRows, sectionRows, implRows, langs] = await Promise.all([
      this.db
        .select({
          slug: technologies.slug,
          name: technologies.name,
          status: technologies.status,
          isPrimary: conceptTechnologies.isPrimary,
        })
        .from(conceptTechnologies)
        .innerJoin(technologies, eq(technologies.id, conceptTechnologies.technologyId))
        .where(eq(conceptTechnologies.conceptId, c.id))
        .orderBy(asc(conceptTechnologies.sort)),
      this.db
        .select({
          slug: concepts.slug,
          title: concepts.title,
          status: concepts.status,
          strength: conceptPrerequisites.strength,
        })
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
        })
        .from(conceptReferences)
        .innerJoin(references, eq(references.id, conceptReferences.referenceId))
        .where(eq(conceptReferences.conceptId, c.id))
        .orderBy(asc(conceptReferences.sort)),
      this.db.select().from(sections).where(eq(sections.conceptId, c.id)),
      this.db
        .select({ impl: implementations, lang: programmingLanguages })
        .from(implementations)
        .innerJoin(programmingLanguages, eq(programmingLanguages.id, implementations.languageId))
        .where(eq(implementations.conceptId, c.id)),
      this.db.select().from(programmingLanguages).orderBy(asc(programmingLanguages.sort)),
    ]);

    const pick = (s: { publishedRevisionId: string | null; openRevisionId: string | null }) =>
      mode === 'preview' ? (s.openRevisionId ?? s.publishedRevisionId) : s.publishedRevisionId;
    const revIds = [...sectionRows.map(pick), ...implRows.map((r) => pick(r.impl))].filter(
      (x): x is string => !!x,
    );
    const revs = revIds.length
      ? await this.db.select().from(contentRevisions).where(inArray(contentRevisions.id, revIds))
      : [];
    const byId = new Map(revs.map((r) => [r.id, r]));

    const levels = SKILL_LEVELS.map((level) => ({
      level,
      sections: sectionRows
        .filter((s) => s.level === level && !s.notApplicableReason)
        .map((s) => {
          const id = pick(s);
          const r = id ? byId.get(id) : undefined;
          return r ? { kind: s.kind as SectionKind, body: r.body as SectionBody, ...revisionMeta(r) } : null;
        })
        .filter((x) => x !== null)
        .sort((a, b) => sectionKindIndex(a.kind) - sectionKindIndex(b.kind)),
    })).filter((l) => l.sections.length > 0);

    const impls = implRows
      .map(({ impl, lang }) => {
        const id = pick(impl);
        const r = id ? byId.get(id) : undefined;
        return r
          ? { language: lang.slug, role: impl.role, body: r.body as ImplementationBody, ...revisionMeta(r) }
          : null;
      })
      .filter((x) => x !== null);

    // Languages the learner can switch between: any language that has an implementation or a code variant.
    const used = new Set(impls.map((i) => i.language));
    for (const l of levels)
      for (const s of l.sections)
        for (const b of s.body.blocks)
          if (b.type === 'code_variants') Object.keys(b.variants).forEach((k) => used.add(k));

    return {
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      baseDifficulty: c.baseDifficulty as SkillLevel,
      estMinutes: c.estMinutes,
      techVersionNote: c.techVersionNote,
      status: c.status as ContentStatus,
      lastReviewedAt: c.lastReviewedAt?.toISOString() ?? null,
      technologies: techRows
        .filter((t) => mode === 'preview' || t.status === 'published')
        .map(({ slug, name, isPrimary }) => ({ slug, name, isPrimary })),
      prerequisites: prereqRows
        .filter((p) => mode === 'preview' || p.status === 'published')
        .map(({ slug, title, strength }) => ({
          slug,
          title,
          strength: strength as 'required' | 'recommended',
        })),
      objectives: objectives as { level: SkillLevel; text: string }[],
      references: refRows,
      languages: langs
        .filter((l) => used.has(l.slug))
        .map((l) => ({ slug: l.slug, name: l.name, fileExt: l.fileExt })),
      levels,
      implementations: impls,
      preview: mode === 'preview',
    };
  }

  /** Full-text search with a trigram fallback so typos ("binry search") still match. Published content only. */
  async search(q: string): Promise<SearchResultDto> {
    const conceptRows = (await this.db.execute(sql`
      select c.slug, c.title, c.summary, c.base_difficulty as "baseDifficulty", c.est_minutes as "estMinutes",
        (select t.name from concept_technologies ct join technologies t on t.id = ct.technology_id
          where ct.concept_id = c.id and t.status = 'published' order by ct.sort limit 1) as technology,
        greatest(ts_rank(c.search, websearch_to_tsquery('english', ${q})), word_similarity(${q}, c.title)) as score
      from concepts c
      where c.status = 'published'
        and (c.search @@ websearch_to_tsquery('english', ${q}) or word_similarity(${q}, c.title) > 0.3)
      order by score desc, c.title
      limit 10`)) as unknown as { rows: Record<string, unknown>[] };
    const techRows = (await this.db.execute(sql`
      select slug, name, kind, summary,
        greatest(ts_rank(search, websearch_to_tsquery('english', ${q})), word_similarity(${q}, name)) as score
      from technologies
      where status = 'published'
        and (search @@ websearch_to_tsquery('english', ${q}) or word_similarity(${q}, name) > 0.3)
      order by score desc, name
      limit 5`)) as unknown as { rows: Record<string, unknown>[] };
    return {
      concepts: conceptRows.rows.map((r) => {
        const { score: _score, ...rest } = r;
        return rest as unknown as SearchResultDto['concepts'][number];
      }),
      technologies: techRows.rows.map((r) => {
        const { score: _score, ...rest } = r;
        return rest as unknown as SearchResultDto['technologies'][number];
      }),
    };
  }
}
