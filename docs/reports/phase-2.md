# Phase 2 completion report — Catalogue & curriculum engine

Date: 2026-12-06 · Status: **complete locally**. CI has not run yet because the repo is not on GitHub.

## Scope delivered

| Area | What works |
| --- | --- |
| Data model | Migration `0001_catalogue_curriculum`: categories, technologies, programming languages, concepts, concept↔technology links, prerequisites (no self-links; cycles rejected by the API), learning objectives, references, sections and implementations. `0002_seed_programming_languages` adds 7 languages. Full-text `tsvector` columns plus `pg_trgm` indexes. |
| 20-section lesson model | Every concept × level (beginner / intermediate / advanced / expert) has 20 fixed section kinds. A section has either a body or a "not applicable" reason, never both. |
| Block content | Typed blocks (Zod discriminated union): paragraph, heading, list, callout, code, code in several languages, code reference, table, steps, exercise, Q&A. Inline formatting is parsed into tokens, not HTML; links are rendered only for safe `https:`/`http:`/`mailto:` hrefs. |
| Implementations | One implementation per concept × language × role, with line notes (ranges checked against the code) and expected output. |
| Revisions & review | Every edit becomes a versioned revision. Draft → in review → approved → published. Older published versions become "Superseded". AI drafts can only reach learners through human approval. **Four-eyes rule:** whoever wrote or submitted a revision cannot approve it. Reviewers approve; only admins publish. Every action is written to the audit log. |
| Learner UI | `/learn` catalogue and `/learn/[tech]` technology pages. `/concepts/[slug]` lesson page: level tabs, outline, objectives, prerequisites, references (Official badge, failed-link marker), a language switcher where only code blocks change, a side-by-side compare view, and an "AI draft" badge on any section that has not been reviewed. Public pages need no sign-in. |
| Search | `/search` page and Ctrl/⌘K palette. Full-text search with a trigram fallback, so typos work ("binry search" finds Binary Search). Only published content is searchable. |
| Admin UI | `/admin/content` concept list and creation; technologies and categories; a concept editor (details, objectives, prerequisites, references, a 20 × 4 sections grid, implementations); a structured block editor with field-level validation; preview of unpublished content; a review queue and review page; "Publish N approved"; publish/unpublish concept. Reviewers see only the review queue and previews. |
| Import CLI | `pnpm content:import` reads YAML from `content/`. Re-running it is safe: unchanged content is skipped. Imported revisions are **AI drafts or in review — never auto-published**. |
| Link checker | `pnpm content:check-links` and an admin button. HEAD request, falling back to GET; 10 s timeout; 4 at a time. The result is stored on each reference and shown to learners when a link is broken. |
| Pilot content | `binary-search`, `variables-and-types` (Java + Python), `http-basics`, plus 6 technologies and 3 categories in `content/catalogue.yaml`. |

## Acceptance criteria

| Criterion | Evidence |
| --- | --- |
| Admin creates a technology, concept and sections in the UI and publishes after review | E2E `content.spec.ts`: creates a category, the Git technology and the Git Commits concept; writes a section with prose and code variants; submits; a separate reviewer approves; the admin publishes the section and the concept; a signed-out learner reads it |
| Java ↔ Python switch changes only code blocks | E2E (switches the language and asserts the prose is unchanged and the URL has `?lang=python`); UI unit tests on the renderer; browser walkthrough |
| Unverified blocks show "AI draft" | API test (`ai_generated` status reaches preview but not the public lesson); renderer test; browser walkthrough. **Not asserted in E2E** — the E2E flow writes human content. |
| Search finds "binry search" | API integration test against the imported pilot content; E2E searches "git comit" in the palette |
| Tests: schema properties, state machine, API integration, E2E, renderer snapshots | All present — see below |

## Verification evidence (run on this machine)

| Gate | Result |
| --- | --- |
| `pnpm lint` | 0 problems |
| `prettier --check .` | clean |
| `pnpm typecheck` | 7/7 tasks pass |
| `pnpm build` | 4/4 packages |
| `pnpm test` | **83 tests pass** — shared 34 (incl. fast-check property tests on block/section schemas and every workflow transition), ui 11 (incl. renderer snapshot), db 3 (trigram + full-text search, constraints), api 35 (16 new content tests) |
| `pnpm test:e2e` | **12 Playwright tests pass**, 3 consecutive runs. Includes axe WCAG 2.2 AA checks on the editor, review page and lesson (dark mode), and a 375 px overflow check on `/learn`, `/search` and the lesson. |
| Code in pilot content | Every snippet was run: Python 3.11, Java 21 (including the exact compiler error shown in the lesson), Node 24 |
| Browser walkthrough | Import → review queue → approve → publish → lesson, language switching, compare view, typo search, editor validation, submit for review |

The 16 content API tests cover: import idempotency; content hidden until published; the four-eyes rule; role checks (learner 403, reviewer cannot publish or edit); in-place draft updates; submit → request changes → resubmit → approve → publish with supersede; preview vs public; audit trail; validation errors with block paths; not-applicable sections; prerequisite cycle rejection; and the link checker with a fake fetch.

### Problems found by testing and fixed

- A slug minimum of 2 characters rejected the language `c`.
- Empty table header cells were rejected (a valid layout).
- Locale-formatted dates caused a React hydration error (#418) on lessons.
- JetBrains Mono ligatures rendered `<=` as `≤` inside code. Ligatures are now off for code.
- Raw Zod messages ("Too small: expected string to have >=1 characters") reached authors. They were replaced with plain messages.
- An empty database had no categories or languages, so the UI could not create a first technology. Added category management and a language seed migration.
- Unselected level tabs in the editor failed dark-mode contrast (axe).
- The new public header overflowed by 12 px at phone width.
- An E2E race: the test checked the review page before navigation had finished.
- The admin nav showed a stray horizontal scrollbar.

## How to import and review the pilot content

```bash
pnpm build
# with a pglite DATABASE_URL, stop the API first (one process per data directory)
pnpm content:import
pnpm dev
```

Then sign in as an admin and open `/admin/content/review`. The pilot lessons were written by Claude (provenance
`ai`, model `claude-opus-5-5`), so they arrive as **AI drafts — please read them before approving**. Approve, then use
"Publish N approved" on each concept, then "Publish concept", and publish the technologies on
`/admin/content/technologies`.

Run the import **without `--as`** if you are the only admin. `--as you@example.com` records you as the author, and the
four-eyes rule then stops you from approving your own import.

## Deviations from the Phase 0 documents

| Planned | Built | Why |
| --- | --- | --- |
| Onboarding technology list moves to the database | Still code constants | The onboarding tables and their migration belong with personalisation in Phase 7; the catalogue slugs already match |
| ISR caching of public lessons | Server-rendered per request (`no-store`) | Correctness first; with a tiny catalogue there is no load. Add cache tags plus revalidate-on-publish in Phase 11 |
| Separate revision tables per entity | One `content_revisions` table for sections and implementations, with `published`/`open` revision pointers on each slot | One review queue and one workflow implementation; the entity type is a column |
| `technology_versions`, `tracks` tables | Not built | No pilot content needs per-version lessons yet. Version-specific notes can live in sections until then |
| Link checker as a scheduled job | CLI + admin button | No job queue exists yet (arrives with the code runner in Phase 3) |
| C++ implementations in the pilot | Python, Java, JavaScript, TypeScript only | No C++ compiler on this machine. Code that has not been run is not published |
| "Verified execution" on implementations | Column exists; the UI shows "Not yet run by the platform" | The sandboxed runner is Phase 3 |

## Known limitations

1. **The pilot content is unreviewed AI-written material.** It is technically checked (all code runs), but it needs your
   review before learners see it — that is the workflow working as designed.
2. **No rich-text editor.** Blocks are edited through structured fields with inline Markdown-like marks. This is
   deliberate (safe, diffable), but slower for long prose.
3. **No revision diff view.** Reviewers see the full revision, not a diff against the published version.
4. **Search uses PostgreSQL only** (no semantic or vector search). This is enough for the catalogue size; embeddings
   arrive with the AI tutor.
5. **No images or diagrams in blocks yet** (needs object storage, Phase 4+).
6. Carried over from Phase 1: per-process rate limits, the PostgreSQL-server path verified only in CI, and no real
   email delivery configured.
