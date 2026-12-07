# DevSkill AI

AI-powered technology learning, coding, practice and certification platform.

**Status:** Phase 2 (catalogue & curriculum engine) complete — see [docs/reports/phase-2.md](docs/reports/phase-2.md).
Phase 1 (foundation): [docs/reports/phase-1.md](docs/reports/phase-1.md).

## Repository layout

```
apps/api        NestJS API (REST under /api/v1, Better Auth under /api/auth, OpenAPI at /api/docs)
apps/web        Next.js web app (proxies /api/* to the API so cookies are first-party)
packages/db     Drizzle schema, SQL migrations, database client (PostgreSQL server or PGlite)
packages/shared Zod schemas, DTO types, constants, pure helpers shared by web and API
packages/ui     Design system: tokens (light/dark) and accessible components
content/        Catalogue and lesson YAML imported by `pnpm content:import`
e2e/            Playwright end-to-end tests
infra/          docker-compose for local Postgres/Redis/MinIO
docs/           PRD, architecture, schema, plan, risks, phase reports
```

## Prerequisites

- Node.js ≥ 22.12 (developed on 24) with corepack (`corepack enable pnpm`)
- Google Chrome (local E2E runs use it; CI installs Playwright Chromium)
- Optional: Docker Desktop for a PostgreSQL server (`infra/docker-compose.dev.yml`)

## First run

```bash
pnpm install
cp apps/api/.env.example apps/api/.env      # then set AUTH_SECRET (command in the file)
pnpm build
pnpm dev                                    # API on :4000, web on :3000
```

Open http://localhost:3000, sign up, then open **http://localhost:3000/dev/mailbox** to click the verification link
(development stores email in the database instead of sending it).

Make yourself an admin either by putting your email in `BOOTSTRAP_SUPER_ADMIN_EMAILS` in `apps/api/.env` (applied at
sign-up and on every API start) or, with the API stopped, `pnpm admin:grant you@example.com super_admin`.

### Database modes

| `DATABASE_URL`                    | Use                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pglite:./.data/pglite` (default) | Local dev without Docker. Real PostgreSQL compiled to WASM, persisted in `apps/api/.data/`. One process at a time. |
| `pglite:memory`                   | Automated tests.                                                                                                   |
| `postgres://…`                    | Docker, staging, production. Required when `NODE_ENV=production`.                                                  |

Migrations run automatically at API start (`DB_AUTO_MIGRATE=true`) or with `pnpm db:migrate`. Change the schema in
`packages/db/src/schema.ts`, then `pnpm db:generate --name <change>` and commit the SQL file.

## Content

```bash
pnpm content:import          # load content/*.yaml (idempotent); new revisions go to the review queue, never auto-published
pnpm content:check-links     # check every reference URL and store the result
```

With a `pglite:` database, stop the API before running either command. If you are the only admin, import without
`--as`, otherwise the four-eyes rule stops you approving your own import. Review at `/admin/content/review`, then
publish from each concept's editor. Details: [docs/reports/phase-2.md](docs/reports/phase-2.md).

## Quality gates

```bash
pnpm lint        # ESLint, zero warnings
pnpm typecheck
pnpm test        # unit + API integration (PGlite, no services needed)
pnpm build
pnpm test:e2e    # builds must exist; starts API (in-memory DB) and web, runs Playwright incl. axe a11y checks
```

CI (`.github/workflows/ci.yml`) runs all of the above and also applies migrations to a real PostgreSQL 16 + pgvector.

## Documentation

| Doc                                                              | Contents                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------ |
| [docs/00-discovery.md](docs/00-discovery.md)                     | Environment inspection, constraints, challenged requirements |
| [docs/01-prd.md](docs/01-prd.md)                                 | Product requirements                                         |
| [docs/02-architecture.md](docs/02-architecture.md)               | Architecture and stack decisions                             |
| [docs/03-database-schema.md](docs/03-database-schema.md)         | Logical database design                                      |
| [docs/04-implementation-plan.md](docs/04-implementation-plan.md) | Phases 0–12                                                  |
| [docs/05-risks-and-mvp.md](docs/05-risks-and-mvp.md)             | Risks and MVP scope                                          |
| [docs/api.md](docs/api.md)                                       | API reference                                                |
| [docs/reports/](docs/reports/)                                   | Phase completion reports                                     |
