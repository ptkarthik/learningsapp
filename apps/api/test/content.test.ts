import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, sql, users } from '@devskill/db';
import type { ConceptEditorDto, LessonDto, ReviewQueueItemDto } from '@devskill/shared';
import { importContent } from '../src/content/importer.js';
import { checkLinks } from '../src/content/link-checker.js';
import { ORIGIN, signUpVerified, startTestApp } from './helpers.js';

const CONTENT_DIR = fileURLToPath(new URL('../../../content', import.meta.url));

let t: Awaited<ReturnType<typeof startTestApp>>;
type Agent = ReturnType<typeof t.agent>;
let admin: Agent;
let reviewer: Agent;
let learner: Agent;
let adminId: string;

beforeAll(async () => {
  t = await startTestApp({ BOOTSTRAP_SUPER_ADMIN_EMAILS: 'editor@example.test' });
  admin = await signUpVerified(t.server, t.agent, 'Eddie Editor', 'editor@example.test');
  reviewer = await signUpVerified(t.server, t.agent, 'Rita Reviewer', 'rita@example.test');
  learner = await signUpVerified(t.server, t.agent, 'Lee Learner', 'lee@example.test');
  const [a] = await t.handle.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'editor@example.test'));
  const [r] = await t.handle.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'rita@example.test'));
  adminId = a!.id;
  await admin
    .post(`/api/v1/admin/users/${r!.id}/roles`)
    .set('Origin', ORIGIN)
    .send({ role: 'reviewer' })
    .expect(201);
});
afterAll(async () => {
  await t.close();
});

const queue = async (): Promise<ReviewQueueItemDto[]> =>
  (await reviewer.get('/api/v1/admin/content/review-queue').expect(200)).body;

describe('content import', () => {
  it('imports the pilot content as unreviewed AI drafts, and is idempotent', async () => {
    const report = await importContent(t.handle.db, CONTENT_DIR, { importedBy: adminId });
    expect(report.concepts.map((c) => c.slug).sort()).toEqual([
      'binary-search',
      'http-basics',
      'variables-and-types',
    ]);
    expect(report.warnings).toEqual([]);
    expect(report.concepts.every((c) => c.created && c.revisionsCreated > 5)).toBe(true);

    const again = await importContent(t.handle.db, CONTENT_DIR, { importedBy: adminId });
    expect(again.concepts.every((c) => !c.created && c.revisionsCreated === 0)).toBe(true);

    const q = await queue();
    expect(q.length).toBeGreaterThan(30);
    expect(q.every((i) => i.status === 'ai_generated' && i.authorKind === 'ai')).toBe(true);
  });

  it('shows learners nothing until technologies, sections and concepts are published', async () => {
    expect((await t.agent().get('/api/v1/catalogue').expect(200)).body).toEqual([]);
    await t.agent().get('/api/v1/concepts/binary-search').expect(404);
    expect((await t.agent().get('/api/v1/search?q=binary').expect(200)).body.concepts).toEqual([]);
  });
});

describe('review workflow', () => {
  let firstRevision: string;

  it('restricts review endpoints by role', async () => {
    await learner.get('/api/v1/admin/content/review-queue').expect(403);
    await t.agent().get('/api/v1/admin/content/review-queue').expect(401);
    // reviewers can review but not author
    await reviewer
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({ body: { blocks: [{ type: 'paragraph', text: 'x' }] } })
      .expect(403);
  });

  it('blocks the importer from approving their own import (four-eyes)', async () => {
    const item = (await queue()).find(
      (i) => i.concept.slug === 'binary-search' && i.slotLabel === 'Beginner · What is it?',
    )!;
    firstRevision = item.revisionId;
    const res = await admin
      .post(`/api/v1/admin/content/revisions/${item.revisionId}/approve`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(403);
    expect(res.body.code).toBe('own_revision');
  });

  it('does not allow publishing before approval, or approval by a learner', async () => {
    const res = await admin
      .post(`/api/v1/admin/content/revisions/${firstRevision}/publish`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(409);
    expect(res.body.code).toBe('invalid_state');
    await learner
      .post(`/api/v1/admin/content/revisions/${firstRevision}/approve`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(403);
  });

  it('lets a reviewer approve, and only an admin publish', async () => {
    const approved = await reviewer
      .post(`/api/v1/admin/content/revisions/${firstRevision}/approve`)
      .set('Origin', ORIGIN)
      .send({ notes: 'Checked against the bisect docs.' })
      .expect(200);
    expect(approved.body).toMatchObject({
      status: 'verified',
      reviewedByName: 'Rita Reviewer',
      reviewNotes: 'Checked against the bisect docs.',
    });
    await reviewer
      .post(`/api/v1/admin/content/revisions/${firstRevision}/publish`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(403);
    const published = await admin
      .post(`/api/v1/admin/content/revisions/${firstRevision}/publish`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    expect(published.body.status).toBe('published');
  });

  it('refuses to publish a concept with no published sections', async () => {
    const res = await admin
      .post('/api/v1/admin/content/concepts/http-basics/publish')
      .set('Origin', ORIGIN)
      .send({})
      .expect(409);
    expect(res.body.code).toBe('nothing_published');
  });

  it('publishes reviewed content to learners', async () => {
    // Reviewer approves the rest of binary-search; admin publishes everything approved in one go.
    for (const i of (await queue()).filter((x) => x.concept.slug === 'binary-search'))
      await reviewer
        .post(`/api/v1/admin/content/revisions/${i.revisionId}/approve`)
        .set('Origin', ORIGIN)
        .send({})
        .expect(200);
    const bulk = await admin
      .post('/api/v1/admin/content/concepts/binary-search/publish-approved')
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    expect(bulk.body.published).toBeGreaterThan(10);
    await admin
      .post('/api/v1/admin/content/concepts/binary-search/publish')
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    await admin
      .patch('/api/v1/admin/content/technologies/dsa')
      .set('Origin', ORIGIN)
      .send({ status: 'published' })
      .expect(200);

    const cat = (await t.agent().get('/api/v1/catalogue').expect(200)).body;
    expect(cat).toEqual([
      expect.objectContaining({
        slug: 'cs-fundamentals',
        technologies: [expect.objectContaining({ slug: 'dsa', conceptCount: 1 })],
      }),
    ]);

    const lesson: LessonDto = (await t.agent().get('/api/v1/concepts/binary-search').expect(200)).body;
    expect(lesson.preview).toBe(false);
    expect(lesson.levels.map((l) => l.level)).toEqual(['beginner', 'intermediate']);
    expect(lesson.levels[0]!.sections[0]).toMatchObject({
      kind: 'what_is',
      status: 'published',
      authorKind: 'ai',
    });
    expect(lesson.languages.map((l) => l.slug)).toEqual(['java', 'python', 'javascript', 'typescript']);
    expect(lesson.implementations).toHaveLength(4);
    // the prerequisite concept is not published yet, so it is hidden from learners
    expect(lesson.prerequisites).toEqual([]);
    expect(lesson.lastReviewedAt).not.toBeNull();

    const tech = (await t.agent().get('/api/v1/catalogue/technologies/dsa').expect(200)).body;
    expect(tech.concepts.map((c: { slug: string }) => c.slug)).toEqual(['binary-search']);
  });

  it('finds published concepts despite typos, and never unpublished ones', async () => {
    const typo = (await t.agent().get('/api/v1/search?q=binry%20serch').expect(200)).body;
    expect(typo.concepts.map((c: { slug: string }) => c.slug)).toContain('binary-search');
    expect(typo.concepts[0]).toMatchObject({
      slug: 'binary-search',
      technology: 'Data Structures & Algorithms',
    });
    const fts = (await t.agent().get('/api/v1/search?q=sorted%20list').expect(200)).body;
    expect(fts.concepts.map((c: { slug: string }) => c.slug)).toContain('binary-search');
    const hidden = (await t.agent().get('/api/v1/search?q=http').expect(200)).body;
    expect(hidden.concepts).toEqual([]);
    await t.agent().get('/api/v1/search?q=x').expect(422);
  });
});

describe('editing published content', () => {
  const body = { blocks: [{ type: 'paragraph', text: 'A rewritten introduction to **binary search**.' }] };

  it('keeps learners on the published revision while a draft is edited and previewed', async () => {
    const saved = await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({ body })
      .expect(200);
    expect(saved.body.revision).toMatchObject({ status: 'draft', version: 2, authorKind: 'human' });

    const lesson: LessonDto = (await t.agent().get('/api/v1/concepts/binary-search').expect(200)).body;
    expect(JSON.stringify(lesson.levels[0]!.sections[0]!.body)).not.toContain('rewritten');

    const preview: LessonDto = (
      await reviewer.get('/api/v1/admin/content/concepts/binary-search/preview').expect(200)
    ).body;
    expect(preview.preview).toBe(true);
    expect(preview.levels[0]!.sections[0]).toMatchObject({ status: 'draft' });
    await learner.get('/api/v1/admin/content/concepts/binary-search/preview').expect(403);
  });

  it("updates the author's own draft in place, and skips identical saves", async () => {
    const again = await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({
        body: { blocks: [...body.blocks, { type: 'callout', tone: 'tip', text: 'Sorted input only.' }] },
      })
      .expect(200);
    expect(again.body.revision.version).toBe(2);
    const same = await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({
        body: { blocks: [...body.blocks, { type: 'callout', tone: 'tip', text: 'Sorted input only.' }] },
      })
      .expect(200);
    expect(same.body).toEqual({ changed: false, revision: null });
  });

  it('runs submit → request changes → resubmit → approve → publish, superseding the old revision', async () => {
    const editor: ConceptEditorDto = (
      await admin.get('/api/v1/admin/content/concepts/binary-search').expect(200)
    ).body;
    const slot = editor.sections.find((s) => s.level === 'beginner' && s.kind === 'what_is')!;
    const revId = slot.open!.revisionId;
    const oldPublished = slot.published!.revisionId;

    await admin
      .post(`/api/v1/admin/content/revisions/${revId}/submit`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    const changes = await reviewer
      .post(`/api/v1/admin/content/revisions/${revId}/request-changes`)
      .set('Origin', ORIGIN)
      .send({ notes: 'Mention the sorted requirement in the first paragraph.' })
      .expect(200);
    expect(changes.body.status).toBe('draft');
    await admin
      .post(`/api/v1/admin/content/revisions/${revId}/submit`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    await reviewer
      .post(`/api/v1/admin/content/revisions/${revId}/approve`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);
    await admin
      .post(`/api/v1/admin/content/revisions/${revId}/publish`)
      .set('Origin', ORIGIN)
      .send({})
      .expect(200);

    const old = (await reviewer.get(`/api/v1/admin/content/revisions/${oldPublished}`).expect(200)).body;
    expect(old.status).toBe('deprecated');
    const lesson: LessonDto = (await t.agent().get('/api/v1/concepts/binary-search').expect(200)).body;
    expect(JSON.stringify(lesson.levels[0]!.sections[0]!.body)).toContain('rewritten');

    const audit = (await admin.get('/api/v1/admin/audit-log').expect(200)).body.items as { action: string }[];
    for (const a of ['revision.submit', 'revision.request_changes', 'revision.approve', 'revision.publish'])
      expect(audit.map((e) => e.action)).toContain(a);
  });

  it('validates content and slots', async () => {
    const bad = await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({ body: { blocks: [{ type: 'table', headers: ['a', 'b'], rows: [['only one']] }] } })
      .expect(422);
    expect(bad.headers['content-type']).toContain('application/problem+json');
    await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/beginner/what_is')
      .set('Origin', ORIGIN)
      .send({ body, notApplicableReason: 'both' })
      .expect(422);
    await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/grandmaster/what_is')
      .set('Origin', ORIGIN)
      .send({ body })
      .expect(404);
    await admin
      .put('/api/v1/admin/content/concepts/binary-search/implementations/cobol/reference')
      .set('Origin', ORIGIN)
      .send({ body: { code: 'x' } })
      .expect(422);
  });

  it('marks a section as not applicable', async () => {
    await admin
      .put('/api/v1/admin/content/concepts/binary-search/sections/expert/diagram')
      .set('Origin', ORIGIN)
      .send({ notApplicableReason: 'Covered by the interactive visualiser in Phase 4.' })
      .expect(200);
    const editor: ConceptEditorDto = (
      await admin.get('/api/v1/admin/content/concepts/binary-search').expect(200)
    ).body;
    expect(
      editor.sections.find((s) => s.level === 'expert' && s.kind === 'diagram')?.notApplicableReason,
    ).toContain('visualiser');
  });
});

describe('catalogue administration', () => {
  it('creates a technology and concept, rejecting duplicates, unknown references and prerequisite cycles', async () => {
    await admin
      .post('/api/v1/admin/content/technologies')
      .set('Origin', ORIGIN)
      .send({
        slug: 'playwright',
        categorySlug: 'web-networking',
        name: 'Playwright',
        kind: 'framework',
        docsUrl: 'https://playwright.dev/docs/intro',
      })
      .expect(201);
    await admin
      .post('/api/v1/admin/content/technologies')
      .set('Origin', ORIGIN)
      .send({ slug: 'playwright', categorySlug: 'web-networking', name: 'Dup', kind: 'framework' })
      .expect(409);
    await admin
      .post('/api/v1/admin/content/technologies')
      .set('Origin', ORIGIN)
      .send({
        slug: 'insecure',
        categorySlug: 'web-networking',
        name: 'X',
        kind: 'tool',
        docsUrl: 'http://example.com',
      })
      .expect(422);
    await admin
      .post('/api/v1/admin/content/concepts')
      .set('Origin', ORIGIN)
      .send({ slug: 'locators', title: 'Locators', baseDifficulty: 'beginner', technologies: ['nope'] })
      .expect(422);
    await admin
      .post('/api/v1/admin/content/concepts')
      .set('Origin', ORIGIN)
      .send({ slug: 'locators', title: 'Locators', baseDifficulty: 'beginner', technologies: ['playwright'] })
      .expect(201);
    // binary-search already lists variables-and-types; the reverse edge would be a cycle
    const cyc = await admin
      .patch('/api/v1/admin/content/concepts/variables-and-types')
      .set('Origin', ORIGIN)
      .send({ prerequisites: [{ slug: 'binary-search' }] })
      .expect(422);
    expect(cyc.body.code).toBe('prerequisite_cycle');
    await admin
      .patch('/api/v1/admin/content/concepts/locators')
      .set('Origin', ORIGIN)
      .send({ prerequisites: [{ slug: 'locators' }] })
      .expect(422);
    await learner.post('/api/v1/admin/content/concepts').set('Origin', ORIGIN).send({}).expect(403);
  });
});

describe('link checker', () => {
  it('records status codes, falls back to GET when HEAD is refused and treats network errors as 0', async () => {
    await t.handle.db.execute(sql`delete from concept_references`);
    await t.handle.db.execute(sql`delete from "references"`);
    await t.handle.db.execute(sql`insert into "references" (url, title) values
      ('https://ok.test/', 'ok'), ('https://nohead.test/', 'nohead'), ('https://gone.test/', 'gone'), ('https://down.test/', 'down')`);
    const calls: string[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url}`);
      if (url.includes('down')) throw new TypeError('fetch failed');
      const status = url.includes('gone')
        ? 404
        : url.includes('nohead') && init?.method === 'HEAD'
          ? 405
          : 200;
      return new Response(null, { status });
    }) as typeof fetch;
    const results = await checkLinks(t.handle.db, { fetchImpl: fakeFetch });
    expect(results.map((r) => [r.url, r.status, r.ok])).toEqual([
      ['https://down.test/', 0, false],
      ['https://gone.test/', 404, false],
      ['https://nohead.test/', 200, true],
      ['https://ok.test/', 200, true],
    ]);
    expect(calls).toContain('GET https://nohead.test/');
    const rows = (await t.handle.db.execute(
      sql`select url, last_status from "references" where last_checked_at is not null`,
    )) as unknown as {
      rows: unknown[];
    };
    expect(rows.rows).toHaveLength(4);
  });
});
