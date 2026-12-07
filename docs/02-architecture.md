# 02 — System Architecture

Version 0.1 · 2026-12-05

## 1. Shape of the system: modular monolith + isolated executors
A microservice split is not justified for a small team. The system is **one TypeScript codebase** deployed as three process types, plus an **isolated code-execution tier** that shares nothing with them.

```mermaid
flowchart LR
  subgraph Client
    W[Next.js web app<br/>Monaco · Visualiser · Pyodide/JS worker]
  end
  subgraph App tier  [trusted hosts]
    API[API (NestJS)<br/>REST + SSE · auth · domain modules]
    WK[Worker (NestJS standalone)<br/>BullMQ consumers · cron]
  end
  subgraph Data
    PG[(PostgreSQL 16<br/>+ pgvector + pg_trgm)]
    RD[(Redis<br/>queues · cache · rate limits)]
    S3[(S3-compatible storage<br/>certs PDFs · uploads)]
  end
  subgraph Exec tier  [untrusted code, separate VMs]
    EG[Execution gateway<br/>(API module, adapter)]
    J0[Judge0 ≥1.13.1 cluster<br/>isolate sandbox · no network]
    BR[Browser-test runner (Phase 5)<br/>ephemeral containers · Playwright]
  end
  subgraph External
    LLM[LLM providers<br/>Anthropic default · OpenAI-compatible · mock]
    EMB[Embeddings provider]
    FEEDS[Official feeds/APIs<br/>GitHub · NVD · OSV · RSS]
    MAIL[Email provider]
  end
  W -- HTTPS cookie session --> API
  API --> PG & RD & S3
  WK --> PG & RD & S3
  API --> EG --> J0
  WK --> EG
  EG --> BR
  API --> LLM
  WK --> LLM & EMB & FEEDS & MAIL
```

### Why these choices
| Decision | Choice | Rationale | Rejected |
|---|---|---|---|
| Language | **TypeScript end-to-end** | Content block schemas, question schemas, visualiser trace types and API contracts are shared by browser and server (one Zod definition → validation + types + OpenAPI). One language for a small team. | Python FastAPI backend: good for ML, but forces duplicated schemas; nothing in v1 needs Python server-side ML. A Python worker can be added later behind the queue. |
| Frontend | **Next.js (App Router) + React + Tailwind + Radix** | SSR/ISR for SEO-able catalogue & lesson pages and public certificate pages; mature ecosystem; Monaco works client-side. | SPA-only (loses SEO for lessons/cert verification). |
| Backend | **NestJS** (Fastify adapter) | Enforced module boundaries, DI, guards for RBAC, OpenAPI generation, testability. | Next.js route handlers as the backend: long-running jobs, SSE, workers and RBAC become tangled with UI. |
| ORM/migrations | **Drizzle ORM + drizzle-kit migrations** | SQL-first, first-class pgvector & Postgres types, typed queries, plain SQL migrations reviewable in PRs. | Prisma (pgvector unsupported natively, heavier runtime). |
| Database | **PostgreSQL 16** with `pgvector`, `pg_trgm`, `citext` | One database for relational, full-text search, trigram fuzzy search and embeddings at MVP scale (≤ ~5 M vectors). | Separate vector DB (unjustified until scale); Elasticsearch (ops cost). Meilisearch is the planned upgrade if search quality/latency demands it. |
| Queue/cache | **Redis + BullMQ** | Background jobs (AI generation, verification runs, ingestion, PDFs, emails), cron, rate limiting, caching. | Kafka/RabbitMQ (overkill). |
| Auth | **Better Auth** (TS library, Drizzle adapter) inside API, DB-backed sessions, httpOnly cookies | Owns data in our DB, supports email/password, OAuth, email verification, RBAC; no per-MAU vendor cost. | Auth0/Clerk (cost, lock-in); hand-rolled auth (risk). |
| Code execution | **Judge0 CE ≥ 1.13.1 self-hosted on dedicated Linux VMs**, behind an `ExecutionProvider` interface | Mature, 60+ languages, `isolate` sandbox, per-submission CPU/wall/memory/process/file limits, network disable, batch submissions, horizontal scaling by adding workers. | Piston (fewer resource controls); building our own (huge security surface); running Docker-per-run on app hosts (forbidden by brief). |
| Browser automation exercises | Separate **browser-test runner**: ephemeral rootless containers (gVisor/Firecracker where available) with Playwright image, allow-listed network to a platform-owned demo app only | Judge0 can't run browsers. | Running Playwright in Judge0. |
| AI | `packages/ai` provider abstraction; default **Anthropic Claude** (tutor: Sonnet-class; cheap tasks: Haiku-class); OpenAI-compatible adapter; **mock provider** for dev/tests | Vendor independence, cost tiers per task, deterministic tests. | Hard-wiring one SDK. |
| Storage | S3 API (MinIO in dev, Cloudflare R2/AWS S3 in prod) | Certificates PDFs, project uploads, exports. | Filesystem. |
| PDF | Render certificate HTML template → PDF with headless Chromium (Playwright) in worker | Pixel-perfect, same template as web page. | Hand-drawn PDF libs. |
| Observability | OpenTelemetry → (Grafana/Tempo/Loki or vendor), Sentry for errors, pino structured logs | Standard, vendor-neutral. | — |

## 2. Monorepo layout
```
devskill-ai/
  apps/
    web/            Next.js app (learner UI, admin UI under /admin, public cert pages)
    api/            NestJS HTTP API (REST + SSE)
    worker/         NestJS standalone: BullMQ processors + schedulers
  packages/
    shared/         Zod schemas: API DTOs, content blocks, question types, enums
    db/             Drizzle schema, migrations, seed/import CLI
    ai/             Provider interface, Anthropic/OpenAI-compatible/mock adapters, prompt registry
    exec/           ExecutionProvider interface, Judge0 adapter, local fake for tests, harness templates
    viz-engine/     Algorithm step generators (pure TS) + trace types + renderers (React/SVG)
    ui/             Design system: tokens, Radix-based components, gallery
    config/         tsconfig/eslint/prettier presets
  content/          Bulk-authoring sources (YAML/MD) imported into DB via CLI; DB is source of truth
  infra/
    docker-compose.dev.yml   postgres, redis, minio, mailpit
    judge0/                  VM provisioning (cloud-init/Ansible) + judge0.conf hardening
    deploy/                  production manifests
  docs/             PRD, architecture, schema, plan, ADRs, API reference (generated)
  e2e/              Playwright end-to-end tests
```
Tooling: pnpm workspaces + Turborepo, Vitest (unit), Supertest/Testcontainers (API integration against real Postgres/Redis), Playwright (E2E), GitHub Actions CI.

## 3. Backend domain modules (bounded contexts)
Each module owns its tables, exposes a service interface; cross-module access goes through services or domain events (in-process event bus + outbox table for jobs), never another module's tables.

| Module | Responsibilities |
|---|---|
| `identity` | users, sessions, OAuth, roles, profile/onboarding |
| `catalog` | categories, technologies, versions, programming languages, search |
| `curriculum` | concepts, levels, sections, blocks, implementations, references, revisions, review workflow |
| `viz` | visualisation definitions, language line maps, input schemas |
| `execution` | run/submit APIs, provider adapters, harness assembly, result normalisation, quotas |
| `practice` | question bank, selection (FSRS + adaptive), attempts, grading |
| `progress` | events, mastery model, streaks, hours, dashboard read models |
| `roadmap` | roadmaps, milestones, user roadmaps, skill model, gap analysis |
| `tutor` | conversations, retrieval, prompt assembly, streaming, usage metering |
| `projects` | projects, steps, submissions, evaluations |
| `interview` | tracks, mock interview sessions, evaluations |
| `assessment` | assessments, attempts, server-side timing/grading, integrity signals |
| `certification` | rule evaluation, issuance, signing, PDF, verification, revocation |
| `intel` | sources, ingestion, dedupe, classification, summaries, notifications |
| `admin` | admin-only orchestration endpoints, audit log, system health |

## 4. Key designs

### 4.1 Concept model (multi-language without duplication)
```
Concept (language-agnostic)            e.g. "binary-search"
 ├─ ConceptLevel × 4                   beginner … expert
 │   └─ Section × ≤20 (typed)          what_is, analogy, internals, …
 │       └─ Block[] (JSON, Zod-typed)  paragraph | callout | diagram | code_ref | viz_embed | exercise_ref | table
 ├─ Implementation × N languages       code, line notes[], complexity, runnable harness, verified run id
 ├─ Visualisation (optional)           engine key + default input + per-language line maps
 ├─ Questions (many)                   typed, tests, status
 └─ Prerequisites / Skills / References
```
A `code_ref` block points to `{implementationRole: "reference" | "iterative" | …}`; the renderer resolves it to the learner's selected language and falls back to the closest available language with a notice.

### 4.2 Content lifecycle & verification
`draft → ai_generated → in_review → verified → published → (deprecated)`
1. Author or AI creates a revision (provenance: human id or model + prompt version).
2. **Automated checks** (worker): schema validation; every code block executed in the sandbox and its stated output compared; links resolved (HTTP 200, domain allow-list for "official"); question reference solutions pass tests and mutants fail.
3. **Human review** in admin queue; reviewer approves → `verified`.
4. Publish creates an immutable published revision; lesson pages are cached by revision id.

### 4.3 Code execution flow
1. Client `POST /exec/runs` `{languageId, source, stdin, purpose}` → API validates size (≤ 64 KB), quota (Redis token bucket per user), language enabled.
2. Execution module wraps source with a harness if purpose = `submit` (per-language test harness templates in `packages/exec`), batches test cases to Judge0 with limits from `programming_languages.exec_limits` (e.g. CPU 2 s, wall 5 s, memory 256 MB, max processes 60, max file 1 MB, `enable_network=false`).
3. Results normalised (status, stdout ≤ 64 KB truncated, stderr, compile output parsed to line/col where possible, time, memory) → stored in `executions` / `submission_results`.
4. Hidden test inputs/outputs never leave the server; learner sees pass/fail counts + first failing *visible* case.
5. Judge0 hosts: dedicated VMs, private network only, no credentials on box beyond Judge0's own, API key between gateway and Judge0, autoscaled by queue depth. Failure → circuit breaker; JS/Python fall back to in-browser run (non-graded).

### 4.4 Visualiser engine
- `packages/viz-engine`: each algorithm is a pure generator `function* bubbleSort(input): Generator<Step>`; a `Step` = `{tag, narration, state: StructureSnapshot, highlights, vars, complexityCounters}`. Deterministic → unit-testable (final state equals reference result for random inputs, property-based tests).
- Renderers per structure type (`ArrayBars`, `NodeGraph`, `Tree`, `Grid`, `StackQueue`, `HashBuckets`) consume snapshots; animation is interpolation between snapshots (Framer Motion / requestAnimationFrame), so prev/next/scrub are free.
- Per-language `lineMap: {tag → lineNumbers}` stored in DB beside the implementation; the code panel highlights lines for the current step's tag. CI test asserts every tag emitted has a mapping for every published language.
- Input editor validated by the visualisation's JSON schema (size caps for performance).

### 4.5 AI tutor
- Prompt = system policy (honesty rules, labelling of verified vs general knowledge, refuse to reveal hidden tests/assessment answers) + learner profile (level, depth, language) + retrieved chunks from **verified** content (pgvector similarity over `content_chunks`, filtered by concept/technology) + conversation window + user message.
- Output streamed over SSE. Response metadata records which chunk IDs were cited; UI marks those sentences/blocks "From verified lesson".
- Guardrails: per-user daily token budget; assessment mode disables tutor; prompt-injection hardening (user code and fetched content wrapped as data).
- Prompt templates versioned in `packages/ai/prompts` with snapshot tests against the mock provider and a small offline eval set run on real providers before prompt changes ship.

### 4.6 Practice selection
- Mastery per (user, concept) via a simple Bayesian Knowledge Tracing-style update from attempt outcomes weighted by difficulty.
- Next question: due FSRS reviews first; else from target concept choose difficulty band where predicted success ≈ 70–85%; exclude items seen in the last N days unless due; prefer `verified`.

### 4.7 Assessment & certificate integrity
- Attempt creation server-side: seeded draw from pools per blueprint; questions served one at a time or in sections; server clock enforces deadline; late answers rejected.
- Grading server-side only; answer keys and hidden tests never sent to client.
- Signals: tab blur counts, paste events in code editor, code similarity (normalised token n-gram/winnowing) across attempts and against known public solutions → flagged for review, not auto-fail.
- Certificate payload `{publicId, userId, name, certificationId, score, issuedAt}` canonical JSON signed with Ed25519 (key in KMS/secret store); verification page re-checks signature and revocation; QR encodes the verification URL only.

### 4.8 Technology intelligence pipeline (Phase 10)
`poll(source) → fetch with ETag/If-Modified-Since, robots + rate limit respected → normalise item → dedupe (URL canonicalisation + content SimHash) → classify technology/version (rules first, LLM fallback) → trust level from source registry (official/community) → AI summary (what changed / why care / example) marked AI-generated with source link → reviewer optional for "official" auto-publish, mandatory for community → notify subscribers (digest)`.

## 5. API style
- REST JSON under `/api/v1`, OpenAPI 3.1 generated from Zod DTOs and published at `/api/docs`; SSE for tutor streams and execution progress.
- Errors: RFC 9457 problem+json with stable `code`.
- AuthZ: role guards + resource policies (owner checks); admin endpoints under `/api/v1/admin/*` with audit logging.
- Pagination: cursor-based. Idempotency keys on submit/attempt endpoints.

Representative endpoints:
```
POST /auth/*                          (Better Auth)
GET  /me · PATCH /me/profile
GET  /catalog/categories · /catalog/technologies/:slug · /search?q=
GET  /concepts/:slug?level=&lang=     (published revision, resolved implementations)
POST /concepts/:slug/explain-again    {sectionKey, variant, depth}
GET  /visualizations/:key?lang=
POST /exec/runs · GET /exec/runs/:id
POST /questions/next · POST /questions/:id/attempts
GET  /roadmaps · POST /me/roadmaps · GET /me/roadmaps/:id/gap
POST /tutor/conversations · POST /tutor/conversations/:id/messages (SSE)
POST /assessments/:id/attempts · POST /attempts/:id/responses · POST /attempts/:id/submit
GET  /certificates/verify/:publicId   (public, no auth)
GET  /me/dashboard
/admin/...                            (content, questions, review queue, AI config, sources, jobs, users, health)
```

## 6. Security architecture summary
- Trust zones: browser (untrusted) · app tier (trusted, holds secrets) · exec tier (hostile code, no secrets, no egress) · data tier (private network).
- Secrets via environment/secret manager only; `.env.example` documents every variable; no secrets in DB except encrypted provider credentials (AES-GCM with key from env) when admins configure AI providers in the UI.
- Rate limits: auth endpoints, exec runs, tutor messages, search.
- Content Security Policy strict on web; Monaco and Pyodide loaded from self-hosted assets.
- Dependency scanning (npm audit/Dependabot), SAST (CodeQL), container image scanning for exec images.

## 7. Environments & deployment
| Env | Web/API/Worker | Postgres/Redis | Execution |
|---|---|---|---|
| Local dev | `pnpm dev` on Windows | Docker Desktop compose (or native installs) | Remote dev Judge0 VM **or** hosted Judge0 API key; tests use `FakeExecutionProvider` |
| Staging | Single VM/containers (e.g. Hetzner/DO/Render) | Managed Postgres + Redis | 1 Judge0 VM |
| Production | Web on Vercel or container; API+Worker containers (≥2 replicas) | Managed Postgres (PITR backups) + managed Redis | Judge0 pool (autoscale), browser-test runner pool |

CI/CD: GitHub Actions — lint, typecheck, unit, integration (Testcontainers Postgres/Redis), E2E against built app with fake executor, migrations dry-run; deploy on tag.

## 8. External services
| Service | Needed from | Purpose | Options / notes | Secret(s) |
|---|---|---|---|---|
| LLM API | Phase 6 (stub earlier) | Tutor, explain-again, generation, evaluation | Anthropic (default); any OpenAI-compatible endpoint; mock for dev | `AI_ANTHROPIC_API_KEY`, `AI_OPENAI_COMPAT_*` |
| Embeddings | Phase 6 | Retrieval for tutor | Voyage AI / OpenAI embeddings / local `bge-small` via ONNX (no cost) | `EMBEDDINGS_*` |
| Code execution | Phase 3 | Sandbox runs | Self-hosted Judge0 VM (recommended) or hosted Judge0 API (dev only) | `JUDGE0_URL`, `JUDGE0_AUTH_TOKEN` |
| PostgreSQL 16 + pgvector | Phase 1 | Primary data | Docker locally; Neon/Supabase/RDS/managed | `DATABASE_URL` |
| Redis | Phase 1 | Queues, cache, rate limits | Docker locally; Upstash/managed | `REDIS_URL` |
| Object storage | Phase 9 (or earlier for uploads) | PDFs, uploads | MinIO local; R2/S3 | `S3_*` |
| Email | Phase 1 | Verification, reset, digests | Mailpit locally; Resend/Postmark/SES | `EMAIL_*` |
| OAuth apps | Phase 1 (optional) | GitHub/Google login | Developer consoles | `GITHUB_CLIENT_*`, `GOOGLE_CLIENT_*` |
| GitHub API | Phase 8/10 | Project repo/CI checks, release feeds | GitHub App or token | `GITHUB_APP_*` |
| NVD API, OSV | Phase 10 | Security advisories | Free; NVD key raises rate limit | `NVD_API_KEY` |
| YouTube Data API, Stack Exchange API | Phase 10 (optional) | Resource discovery metadata only | Quotas; attribution required | `YOUTUBE_API_KEY`, `STACKEXCHANGE_KEY` |
| Error tracking | Phase 1 | Sentry (free tier) or self-hosted GlitchTip | `SENTRY_DSN` |
| Hosting | Phase 12 | — | Decide at Phase 11 based on load | — |
