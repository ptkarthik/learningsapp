import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  blockSchema,
  conceptInputSchema,
  implementationBodySchema,
  isLanguageDependentBlock,
  SECTION_KIND_VALUES,
  sectionBodySchema,
  sectionSaveSchema,
  slugSchema,
} from './content.js';
import { inlineToText, isSafeHref, parseInline } from './inline.js';
import { transition, type WorkflowActor } from './workflow.js';

const nonBlank = fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0);
const langSlug = fc.constantFrom('java', 'python', 'javascript', 'typescript');

const arbBlock = fc.oneof(
  nonBlank.map((text) => ({ type: 'paragraph' as const, text })),
  fc
    .array(nonBlank, { minLength: 1, maxLength: 5 })
    .map((items) => ({ type: 'list' as const, ordered: false, items })),
  fc
    .record({ tone: fc.constantFrom('note', 'tip', 'warning', 'danger'), text: nonBlank })
    .map((r) => ({ type: 'callout' as const, ...r })),
  fc
    .dictionary(langSlug, nonBlank, { minKeys: 1 })
    .map((variants) => ({ type: 'code_variants' as const, variants })),
  fc
    .integer({ min: 1, max: 4 })
    .chain((cols) =>
      fc.record({
        headers: fc.array(nonBlank, { minLength: cols, maxLength: cols }),
        rows: fc.array(fc.array(fc.string({ maxLength: 20 }), { minLength: cols, maxLength: cols }), {
          minLength: 1,
          maxLength: 4,
        }),
      }),
    )
    .map((t) => ({ type: 'table' as const, ...t })),
);

describe('content block schema (property tests)', () => {
  it('accepts every well-formed block and round-trips through JSON unchanged', () => {
    fc.assert(
      fc.property(fc.array(arbBlock, { minLength: 1, maxLength: 10 }), (blocks) => {
        const parsed = sectionBodySchema.parse(JSON.parse(JSON.stringify({ blocks })));
        expect(sectionBodySchema.parse(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
      }),
      { numRuns: 300 },
    );
  });

  it('rejects tables whose rows do not match the header count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 1, max: 5 }), (h, c) => {
        fc.pre(h !== c);
        const r = blockSchema.safeParse({
          type: 'table',
          headers: Array.from({ length: h }, (_, i) => `h${i}`),
          rows: [Array.from({ length: c }, () => 'x')],
        });
        expect(r.success).toBe(false);
      }),
    );
  });

  it('rejects unknown block types and raw HTML fields', () => {
    expect(blockSchema.safeParse({ type: 'html', html: '<script>x</script>' }).success).toBe(false);
    expect(sectionBodySchema.safeParse({ blocks: [] }).success).toBe(false);
  });

  it('marks only code_variants and code_ref as language dependent', () => {
    expect(isLanguageDependentBlock({ type: 'code_ref', role: 'reference' })).toBe(true);
    expect(isLanguageDependentBlock({ type: 'code_variants', variants: { java: 'x' } })).toBe(true);
    expect(isLanguageDependentBlock({ type: 'code', language: 'http', code: 'GET /' })).toBe(false);
    expect(isLanguageDependentBlock({ type: 'paragraph', text: 'hi' })).toBe(false);
  });

  it('has exactly 20 section kinds', () => expect(SECTION_KIND_VALUES).toHaveLength(20));

  it('requires either a body or a not-applicable reason, not both', () => {
    expect(
      sectionSaveSchema.safeParse({ notApplicableReason: 'No internals to show at this level' }).success,
    ).toBe(true);
    expect(
      sectionSaveSchema.safeParse({ body: { blocks: [{ type: 'paragraph', text: 'x' }] } }).success,
    ).toBe(true);
    expect(sectionSaveSchema.safeParse({}).success).toBe(false);
  });
});

describe('implementation body', () => {
  it('rejects line notes beyond the end of the code', () => {
    const r = implementationBodySchema.safeParse({
      code: 'a\nb',
      lineNotes: [{ from: 1, to: 3, note: 'x' }],
    });
    expect(r.success).toBe(false);
  });
  it('rejects inverted ranges and accepts valid ones', () => {
    expect(
      implementationBodySchema.safeParse({ code: 'a\nb', lineNotes: [{ from: 2, to: 1, note: 'x' }] })
        .success,
    ).toBe(false);
    expect(
      implementationBodySchema.safeParse({ code: 'a\nb', lineNotes: [{ from: 1, to: 2, note: 'x' }] })
        .success,
    ).toBe(true);
  });
});

describe('slugs and concepts', () => {
  it('accepts kebab-case and rejects everything else', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z0-9]{2,10}(-[a-z0-9]{1,10}){0,3}$/), (s) => {
        expect(slugSchema.safeParse(s).success).toBe(true);
      }),
    );
    for (const bad of ['Binary', '', 'bin--search', '-x', 'x-', 'a b', 'ü-x'])
      expect(slugSchema.safeParse(bad).success).toBe(false);
  });
  it('requires at least one technology', () => {
    expect(
      conceptInputSchema.safeParse({ slug: 'x-y', title: 'X', baseDifficulty: 'beginner', technologies: [] })
        .success,
    ).toBe(false);
  });
});

describe('inline formatter', () => {
  it('parses code, bold, italic and links', () => {
    expect(parseInline('Use `mid` **now** and *then* [docs](https://example.com)')).toEqual([
      { t: 'text', v: 'Use ' },
      { t: 'code', v: 'mid' },
      { t: 'text', v: ' ' },
      { t: 'strong', v: [{ t: 'text', v: 'now' }] },
      { t: 'text', v: ' and ' },
      { t: 'em', v: [{ t: 'text', v: 'then' }] },
      { t: 'text', v: ' ' },
      { t: 'link', v: [{ t: 'text', v: 'docs' }], href: 'https://example.com' },
    ]);
  });
  it('never turns javascript: or protocol-relative URLs into links', () => {
    expect(parseInline('[x](javascript:alert(1))').some((t) => t.t === 'link')).toBe(false);
    expect(isSafeHref('//evil.example')).toBe(false);
    expect(isSafeHref('/concepts/binary-search')).toBe(true);
  });
  it('keeps unmatched markers and preserves all text (property)', () => {
    expect(parseInline('a * b')).toEqual([{ t: 'text', v: 'a * b' }]);
    fc.assert(
      fc.property(
        fc.string({ maxLength: 80 }).filter((s) => !/[\\`*[\]()]/.test(s)),
        (s) => {
          expect(inlineToText(parseInline(s))).toBe(s);
        },
      ),
    );
  });
});

describe('review workflow', () => {
  const admin: WorkflowActor = { id: 'a', roles: ['learner', 'admin'] };
  const reviewer: WorkflowActor = { id: 'r', roles: ['learner', 'reviewer'] };
  const learner: WorkflowActor = { id: 'l', roles: ['learner'] };
  const rev = (
    status: Parameters<typeof transition>[0]['status'],
    authorId: string | null = 'a',
    submittedBy: string | null = 'a',
  ) => ({
    status,
    authorId,
    submittedBy,
  });

  it('follows draft → in_review → verified → published', () => {
    expect(transition(rev('draft'), 'submit', admin)).toEqual({ ok: true, to: 'in_review' });
    expect(transition(rev('in_review'), 'approve', reviewer)).toEqual({ ok: true, to: 'verified' });
    expect(transition(rev('verified'), 'publish', admin)).toEqual({ ok: true, to: 'published' });
  });
  it('lets reviewers approve AI drafts but not the importer', () => {
    expect(transition(rev('ai_generated', null, 'a'), 'approve', reviewer).ok).toBe(true);
    expect(transition(rev('ai_generated', null, 'a'), 'approve', admin)).toMatchObject({
      ok: false,
      reason: 'own_revision',
    });
  });
  it('blocks self-approval, learners and skipping review', () => {
    expect(transition(rev('in_review'), 'approve', admin)).toMatchObject({ reason: 'own_revision' });
    expect(transition(rev('in_review', 'x', 'x'), 'approve', learner)).toMatchObject({ reason: 'forbidden' });
    expect(transition(rev('verified'), 'publish', reviewer)).toMatchObject({ reason: 'forbidden' });
    expect(transition(rev('draft'), 'publish', admin)).toMatchObject({ reason: 'invalid_state' });
    expect(transition(rev('ai_generated'), 'publish', admin)).toMatchObject({ reason: 'invalid_state' });
  });
  it('never reaches published without passing through verified (property)', () => {
    const actions = fc.constantFrom('submit', 'approve', 'request_changes', 'publish' as const);
    const actors = fc.constantFrom(admin, reviewer, learner);
    fc.assert(
      fc.property(
        fc.constantFrom('draft', 'ai_generated' as const),
        fc.array(fc.tuple(actions, actors), { maxLength: 12 }),
        (start, steps) => {
          let state = rev(start, 'a', 'a');
          let sawVerified = false;
          for (const [action, actor] of steps) {
            const r = transition(state, action, actor);
            if (r.ok) {
              if (r.to === 'published') expect(sawVerified && state.status === 'verified').toBe(true);
              if (r.to === 'verified') {
                sawVerified = true;
                expect(actor.id).not.toBe('a');
              }
              state = { ...state, status: r.to };
            }
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});
