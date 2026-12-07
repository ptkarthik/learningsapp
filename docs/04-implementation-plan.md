# 04 — Phase-wise Implementation Plan

Version 0.1 · 2026-12-05

Rules applied to every phase:
- **Definition of done** = acceptance criteria demonstrated in the running app + automated tests green in CI + `pnpm build` clean + migrations apply on an empty DB + completion report (`docs/reports/phase-N.md`) listing what works, what was tested, known limitations. UI existing ≠ done.
- No placeholder buttons: a control that isn't wired is not rendered (feature flags hide unfinished features).
- Content shipped in a phase must pass the verification pipeline once it exists (Phase 2+).
- Effort estimates assume one developer working with AI assistance; they are ranges, not promises.

| Phase | Theme | Est. | MVP? |
|---|---|---|---|
| 0 | Discovery & architecture (this) | done on approval | ✔ |
| 1 | Foundation: monorepo, auth, DB, design system, dashboard shell | 2–3 wks | ✔ |
| 2 | Catalogue + curriculum engine + admin content editor | 3–4 wks | ✔ |
| 3 | Playground + secure execution | 3 wks | ✔ |
| 4 | DSA visualisation engine (core set) | 3 wks | ✔ |
| 5 | SDET Academy core content + browser-test runner | 4–5 wks | ✔ (content) / runner P |
| 6 | AI tutor + practice engine | 3–4 wks | ✔ |
| 7 | Roadmaps + skill-gap | 2 wks | ✔ (SDET roadmap) |
| 8 | Projects + interview prep | 3–4 wks | |
| 9 | Assessments + certification | 3 wks | |
| 10 | Technology intelligence | 3 wks | |
| 11 | Admin depth, analytics, security, performance | 3 wks | |
| 12 | Production hardening, deployment, docs | 2–3 wks | |

MVP (Phases 1–7 slice) ≈ 5–6 months part-time-realistic / ~3.5 months full-time.

---

## Phase 1 — Foundation
**Scope:** monorepo, CI, local infra, DB + migrations, auth, roles, onboarding, design system, app shell, dashboard (real data, empty states), audit log, error handling, logging.
**Technical design:** pnpm + Turborepo; `apps/web` Next.js; `apps/api` NestJS (Fastify); `packages/db` Drizzle; Better Auth with email/password + GitHub OAuth; Docker compose for Postgres(pgvector)/Redis/MinIO/Mailpit; tokens in `packages/ui` (CSS variables, light/dark), Radix + Tailwind components; OpenAPI from Zod; problem+json errors; pino + OpenTelemetry; Sentry hook.
**Tasks:** scaffold workspace & lint/format/typecheck; compose file + `.env.example`; migrations for identity/catalogue base tables; auth flows (signup, verify email, login, logout, reset, OAuth); RBAC guards; onboarding wizard writing `learner_profiles`; design-system gallery page; app shell (nav, theme toggle, command-palette search stub hidden until Phase 2); dashboard API + page; GitHub Actions pipeline.
**Acceptance:** new user signs up, verifies via Mailpit, completes onboarding, sees dashboard with real (empty) state; admin role can open `/admin`, learner gets 403; dark/light persists; keyboard-only navigation works on all Phase 1 pages; Lighthouse a11y ≥ 95.
**Tests:** unit (guards, profile service), integration (auth endpoints with Testcontainers), E2E (signup→onboarding→dashboard; RBAC denial), axe checks in Playwright.
**Limitations:** no content yet; Google OAuth optional.

## Phase 2 — Catalogue & curriculum engine
**Scope:** categories/technologies/versions, concepts, levels, 20-section model, block renderer, implementations with language switcher, revisions + review workflow, references + link checker, search, admin content editor, import CLI.
**Design:** block schema in `packages/shared` (Zod discriminated union); renderer components per block; `content/` YAML → `pnpm content:import` (idempotent upsert by slug, creates revisions); published revision caching (ISR tag revalidation); Postgres FTS + trigram search endpoint; review queue UI.
**Tasks:** migrations (curriculum tables); CRUD + revision services; publish workflow with role checks; lesson page (outline/levels/sections/language switcher/compare view/status badges/last reviewed); search UI (command palette + catalogue page); link-checker job; seed **real** content for 3 pilot concepts end to end (Binary Search, Variables & Types in Java/Python, HTTP Basics).
**Acceptance:** admin creates a technology + concept + sections in UI without code changes and publishes after review; learner switches Java↔Python and only code-bearing blocks change; unverified blocks show "AI draft" badge; search finds "binry search" (typo).
**Tests:** schema validation property tests; revision/publish state-machine unit tests; API integration; E2E author→review→publish→learner view; snapshot tests for block renderer.
**Limitations:** code examples not yet executed (Phase 3 adds verification runs); Explain Again arrives in Phase 6.

## Phase 3 — Playground & secure execution
**Scope:** Monaco editor, run/submit, stdin/stdout, compile/runtime errors, tests (visible/hidden), save/history/reset/download/format, browser runners (JS worker, Pyodide), Judge0 adapter, quotas, **content verification runs** for implementations & code blocks.
**Design:** `ExecutionProvider` interface (`submitBatch`, `getResult`, `capabilities`); `Judge0Provider`, `FakeExecutionProvider` (deterministic, tests), `HostedJudge0Provider` (dev); harness templates per language (stdin-driven tests for MVP; function-signature harness for Java/Python/JS/TS); BullMQ queue for verify jobs; Judge0 VM provisioned by `infra/judge0` script with hardened `judge0.conf` (network off, limits, auth token, private bind).
**Tasks:** provision dev Judge0 VM (needs your cloud account) or configure hosted key; adapter + normalisation + error-line parsing (javac, gcc/g++, csc, tsc, Python traceback); rate limiting; playground page; embedded "Try it" in lessons; snippet save/history; verification job marking implementations `verified` with execution id.
**Acceptance:** Java/Python/JS/TS/C/C++/C# hello-world + stdin program run with time/memory shown; infinite loop → TLE within limit; fork bomb/`socket` attempt contained (documented security test suite passes against the VM); hidden test contents never appear in any API response; Judge0 down → JS/Python still run in browser with "not graded" label.
**Tests:** adapter contract tests (fake + live-tagged suite run nightly against VM); security regression suite (network, fs, process, memory, output flood); E2E run/submit; API test asserting hidden tests absent.
**Limitations:** single-file programs only; no interactive debugger (step-debugging deferred; AI debug assist in Phase 6).

## Phase 4 — DSA visualisation engine
**Scope:** engine + renderers + controls + code/variables/narration panels + input editor; 14 algorithms/structures (see PRD 3.5 MVP set); language line maps for Java/Python/JS/TS (C++/C# next).
**Design:** pure TS generators in `packages/viz-engine`; snapshot interpolation renderer (SVG; Canvas fallback for >200 nodes); tag→line maps in DB; keyboard controls (space, ←/→, +/−); reduced-motion = discrete steps.
**Tasks:** core engine & trace types; renderers ArrayBars, NodeList, StackQueue, Graph; algorithms; per-language reference implementations (verified via Phase 3 pipeline); DSA Lab hub page; embed in lessons.
**Acceptance:** for each algorithm: random valid input → final state equals reference library result (property tests, 1,000 cases); every emitted tag maps to lines in each published language (CI check); prev/next/scrub consistent; screen-reader narration available; 60 fps at 100 elements on mid-range laptop.
**Tests:** property-based (fast-check), line-map completeness, renderer visual snapshots, E2E controls.
**Limitations:** trees/heaps/graphs-advanced, DP tables, backtracking deferred to Phase 4b (post-MVP); no arbitrary user-code visualisation.

## Phase 5 — Automation Testing & SDET Academy
**Scope:** Academy hub; tracks with verified content: JS/TS for testers, Playwright fundamentals→POM→fixtures→parallel→reporting→CI, API testing (HTTP, REST, auth/OAuth/JWT, JSON schema, Playwright request, REST Assured), Git, GitHub Actions; platform-owned **demo practice app** (shop + REST API) for exercises; browser-test runner (post-MVP part).
**Design:** content authored via AI-draft→review pipeline; code exercises that don't need a browser run in Judge0 (TS/Java/Python logic, API client logic against mocked HTTP); browser exercises: MVP = learner runs locally/CI against the hosted demo app and submits repo URL (+ GitHub Actions status via API); later = browser-test runner service.
**Tasks:** ~60 concepts across 6 tracks at Beginner+Intermediate depth (Advanced/Expert for core Playwright topics); demo app (separate small deploy, reset nightly); exercise sets; 2 guided projects outlines (full project engine in Phase 8).
**Acceptance:** every published block `verified`; a learner can complete "Playwright Fundamentals" track end-to-end with progress tracked; demo app stable with seeded data and documented test IDs.
**Tests:** content verification jobs green; E2E track completion; demo app has its own Playwright suite (dogfooding).
**Limitations:** Selenium/Cypress/Appium/WebdriverIO, performance, security, mobile and AI-testing tracks are post-MVP content waves using the same engine.

## Phase 6 — AI tutor & practice engine
**Scope:** provider abstraction, tutor chat (streaming, depths, concept context, retrieval, verified/general labelling), Explain Again, code explain/debug/review, question bank with 6 types, grading, FSRS review, adaptive selection, AI question generation pipeline with validation, quotas & cost metering.
**Design:** `packages/ai` (`complete`, `stream`, `embed`, tool/JSON-schema output), model tiers in `ai_providers.model_map`; prompt registry with versions; retrieval over `content_chunks`; generation pipeline = draft → schema validate → execute reference → mutant check → dedupe → `in_review`.
**Tasks:** adapters (Anthropic, OpenAI-compatible, Mock); chunk/embed job; tutor UI drawer; explain-again UI; practice UI per question type; grading services; FSRS scheduler; adaptive selector; admin review of generated questions; usage dashboard.
**Acceptance:** tutor answers on a lesson cite the lesson chunks and mark uncited claims as general knowledge; Explain Again returns cached variant on repeat; learner never receives the same question twice within 14 days unless due for review; generated code question with wrong reference solution is rejected automatically; mock provider makes the full test suite run offline; per-user daily quota enforced.
**Tests:** prompt snapshot tests (mock), offline eval set (30–50 graded cases) on real provider in nightly job, selector/FSRS unit tests, pipeline tests with deliberately broken drafts.
**Limitations:** AI grading of open design answers is advisory; human review for high-stakes use.

## Phase 7 — Roadmaps & skill-gap
**Scope:** roadmap engine, interactive roadmap view (graph + list), personal copy, placement quiz to skip milestones, completion %, next-item recommender, skill-gap analysis; content: Automation Tester → SDET → Senior SDET roadmap (full), Java Backend (skeleton).
**Acceptance:** completion % derived only from mastery/assessments, not page views; skip requires passing placement check; gap report lists missing skills ranked by milestone order with links.
**Tests:** recommender/gap unit tests on fixture graphs; E2E personalise→skip→progress.

## Phase 8 — Projects & interview prep
**Scope:** project engine (guided/challenge), GitHub-linked submissions + CI status, automated + AI rubric evaluation, reviewer override; interview tracks (junior→architect), question banks, AI mock interviewer with rubric scoring and improvement plan.
**Acceptance:** submission of a starter-repo fork with passing CI gets automated criteria marked; AI review cites rubric items; mock interview produces transcript + per-dimension scores + plan.

## Phase 9 — Assessments & certification
**Scope:** assessment blueprints, server-timed attempts, hidden tests, integrity signals, review of flagged attempts, certification rule engine, issuance, Ed25519 signing, PDF + QR, public verification page, revocation, 2 certifications live (DSA Fundamentals, Playwright Automation Engineer).
**Acceptance:** watching lessons alone never satisfies rules (test); expired attempt can't submit; answer keys never reach client (test); verification page shows valid/revoked/not-found and issuer disclaimer; tampered PDF data fails signature check.

## Phase 10 — Technology intelligence
**Scope:** source registry, pollers (GitHub Releases, RSS/Atom, NVD 2.0, OSV), dedupe, classification, AI summaries labelled, updates dashboard with filters, subscriptions + notifications/digests.
**Acceptance:** a new release on a monitored repo appears within one poll interval with source link and date; duplicates across feeds collapse; community items never displayed as "official"; robots/ETag/rate limits honoured (logged).

## Phase 11 — Admin, analytics, security, performance
**Scope:** full admin (users, progress, AI config UI, sources, jobs, execution stats, system health), product analytics (privacy-respecting, self-hosted e.g. PostHog CE or own events), penetration test checklist (OWASP ASVS L2), load test (k6) on lesson/exec/tutor paths, caching, DB index review.

## Phase 12 — Production hardening & deployment
**Scope:** IaC for staging/prod, Judge0 autoscaling, backups + restore drill, secrets management, CDN, runbooks, SLO alerts, data export/deletion, legal pages (terms, privacy, certificate policy), final docs (API reference, admin guide, content authoring guide).
