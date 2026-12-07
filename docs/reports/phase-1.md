# Phase 1 completion report — Foundation

Date: 2026-12-05 · Status: **complete locally**. CI has not run yet because the repo is not on GitHub.

## Scope delivered
| Area | What works |
|---|---|
| Monorepo | pnpm workspaces + Turborepo; `apps/api`, `apps/web`, `packages/{db,shared,ui}`; shared TS/ESLint/Prettier config |
| Database | Drizzle schema + first SQL migration (`0000_init_identity`); one client for PostgreSQL servers and PGlite (in-process PostgreSQL) so the project runs without Docker; auto-migrate on start; `pnpm db:migrate` CLI |
| Authentication | Better Auth: email/password (10–128 chars), mandatory email verification, auto sign-in after verification, password reset (revokes sessions), sign-out, "sign out other sessions"; GitHub/Google OAuth wired but shown only when configured; brute-force limits on auth endpoints |
| Authorisation | Roles `learner/reviewer/admin/super_admin` in `user_roles`; global session guard + `@Roles` guard; bootstrap super-admins via env or CLI; protections against removing `learner` or your own `super_admin` |
| Profile & onboarding | 4-step wizard (career goal from the 18 roadmaps, experience, preferred language, 18 self-rated technologies, explanation depth, weekly goal, timezone); onboarding enforced before app access; profile settings page |
| Activity tracking | Client heartbeat only while tab visible and user active; server caps credit by wall-clock time between beats, 120 s per beat, 16 h/day; per-learner-timezone days |
| Dashboard | Real data only: streak (current/longest, day counts at ≥5 min), weekly progress vs goal, total time, 14-day chart (hover tooltip + table view), self-rated skills, platform status |
| Admin | Overview (user stats, system health), users (search, cursor pagination, grant/revoke roles), audit log |
| Audit log | Sign-up, onboarding, profile changes, role grants/revocations with actor, diff, IP |
| API platform | `/api/v1` REST, Zod validation, RFC 9457 problem+json errors, OpenAPI at `/api/docs`, helmet, rate limiting (global + heartbeat), health/readiness endpoints, request logging |
| Design system | `@devskill/ui`: light/dark tokens (contrast-checked), Inter + JetBrains Mono (self-hosted), Button, Input, Select, Field (ARIA-wired), ChoiceGroup, Card, Badge (status tones), Alert, Progress, Skeleton, Avatar, EmptyState, Kbd, Stat, Menu; gallery at `/design` |
| Web | Next.js 16 App Router; same-origin API proxy; optimistic route protection (`proxy.ts`); theme menu (light/dark/system); skip link; responsive at 375 px |
| Dev email | `dev-outbox` transport stores mail in DB; `/dev/mailbox` page; refused in production by config validation |
| CI | `.github/workflows/ci.yml`: lint → build → typecheck → tests → migrations on real Postgres 16 + pgvector → Playwright E2E |

## Verification evidence (run on this machine)
| Gate | Result |
|---|---|
| `pnpm lint` | 0 problems |
| `pnpm typecheck` | 7/7 tasks pass |
| `pnpm build` | 4/4 packages; 16 routes |
| `pnpm test` | **43 tests pass** — shared 17, db 2, ui 5, api 19 |
| `pnpm test:e2e` | **11 Playwright tests pass** (desktop Chrome + mobile viewport), including axe WCAG 2.2 AA checks on 7 pages |
| Manual check in browser | Onboarding (dark), dashboard with live heartbeat data, admin users at 375 px (light) |

The API integration tests run the real Nest app against in-memory PostgreSQL. They cover sign-up, the block on unverified sign-in, verification via the email link, password reset end to end, validation errors (422 with field paths), timezone rejection, heartbeat caps, streaks across days, RBAC 401/403, role grant/revoke rules, the audit trail, cursor pagination, the dev mailbox being disabled under SMTP, auth brute-force throttling (429) and config refusing unsafe production settings.

### Problems found by the tests and fixed
- `Field` pointed `aria-describedby` at a hint element that was not rendered (UI unit test).
- Light-theme accent and subtle text failed WCAG contrast (axe). Tokens were recomputed: accent 5.6:1, subtle text 5.0:1. Dark-mode danger buttons now use dark text.
- The account-menu button's accessible name did not contain its visible initials (axe `label-content-name-mismatch`).
- The design page overflowed horizontally on phones.
- The chart series colour was validated separately from the UI accent (chroma and lightness band).

## Deviations from the Phase 0 documents
| Planned | Built | Why |
|---|---|---|
| Fastify adapter | Express 5 adapter | Better Auth's Node handler mounts cleanly before the body parser; no measurable cost at this stage |
| NestJS latest (12) | NestJS 11 | Nest 12 is ESM-only and `nestjs-zod` does not support it yet. Upgrade once it does. |
| `uuid` user PKs, `citext` email | `text` PKs holding UUIDs; unique index on `lower(email)` | Better Auth's model uses string ids; same guarantees |
| Argon2id passwords | Better Auth default (scrypt) | scrypt is OWASP-acceptable; Argon2 can be plugged into Better Auth's hasher later |
| `career_goal_roadmap_id`, `preferred_language_id` FKs | Slugs (`career_goal`, `preferred_language`) | The roadmap and language tables arrive in Phases 2 and 7; slugs are stable for that migration |
| pino + OpenTelemetry + Sentry | Nest logger (JSON in production) + request log | Tracing and error reporting deferred to Phase 11; no external accounts needed yet |
| Redis-backed rate limits | In-memory (Nest throttler, Better Auth memory store) | Redis is not used until queues arrive in Phase 2/3; single API instance for now |
| Mailpit | DB-backed dev outbox + `/dev/mailbox` | No Docker on this machine |

## Known limitations
1. **No real email delivery configured.** Set `EMAIL_TRANSPORT=smtp` and `SMTP_URL` before anyone other than you uses it.
2. **The PostgreSQL-server path has only been verified by type and schema tests locally.** Migrations against a real Postgres run in CI (not run yet) or after you install Docker. PGlite is real Postgres, but connection pooling is untested.
3. **Rate limits are per-process memory.** They reset on restart and are not shared across replicas; Redis replaces them before multi-instance deployment.
4. **Behind the Next.js proxy, the API sees forwarded client IPs.** Correct per-user throttling must be verified on staging with the real proxy chain.
5. **Onboarding option lists are code constants** (`packages/shared/src/constants.ts`). Phase 2 moves technologies into the database-driven catalogue, as the brief requires.
6. **No account deletion or data export yet** (planned for Phase 12). There is also no admin UI to disable a user.
7. **Local E2E runs use your installed Chrome.** Playwright's bundled Chromium could not be installed in this sandboxed environment; CI uses the bundled one.

## Environment changes made on this machine
- Created `%APPDATA%\npm` (already on PATH but missing) and added corepack's `pnpm`/`pnpx` shims there, so `pnpm` works in any terminal.
- Created `apps/api/.env` with a randomly generated `AUTH_SECRET`. It is git-ignored.

## Next: Phase 2 — catalogue & curriculum engine
Start with the content block schema, revisions/review workflow and three pilot concepts taken through the full author → review → publish path (see `docs/04-implementation-plan.md`).
