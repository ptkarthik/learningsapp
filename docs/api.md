# API reference (Phases 1–2)

Live OpenAPI 3 document: `GET /api/docs/openapi.json`, Swagger UI at `/api/docs` (served by the API, proxied by the web app).

Conventions: JSON; session cookie set by Better Auth; errors are RFC 9457 `application/problem+json` with a stable `code`
(`unauthenticated`, `forbidden`, `validation_failed` + `errors[]`, `not_found`, `rate_limited`, `invalid_timezone`,
`user_not_found`, `role_required`, `self_lockout`, `invalid_cursor`, `internal_error`; Phase 2 adds `invalid_state`,
`own_revision`, `nothing_published`, `prerequisite_cycle`, `conflict`; invalid workflow transitions are 409).

## Authentication — `/api/auth/*` (Better Auth)
| Method & path | Purpose |
|---|---|
| `POST /api/auth/sign-up/email` `{name,email,password,callbackURL?}` | Create account (password 10–128 chars); sends verification email; no session until verified |
| `GET /api/auth/verify-email?token=` | Verify email, sign in, redirect to `callbackURL` |
| `POST /api/auth/send-verification-email` `{email,callbackURL?}` | Resend verification |
| `POST /api/auth/sign-in/email` `{email,password}` | Sign in (403 if unverified) |
| `POST /api/auth/sign-in/social` `{provider,callbackURL}` | GitHub/Google, only when configured |
| `POST /api/auth/sign-out` | Sign out |
| `POST /api/auth/request-password-reset` `{email,redirectTo}` | Email a reset link |
| `POST /api/auth/reset-password` `{newPassword,token}` | Reset; revokes other sessions |
| `POST /api/auth/revoke-other-sessions` | Sign out other devices |

## Platform — `/api/v1`
| Method & path | Auth | Purpose |
|---|---|---|
| `GET /health`, `GET /health/ready` | public | Liveness / database readiness |
| `GET /meta` | public | Configured social providers, dev-mailbox flag, password policy |
| `GET /me` | session | Current user, roles, learner profile |
| `POST /me/onboarding` | session | Career goal, experience, preferred language, explanation depth, weekly goal, self-rated skills, timezone |
| `PATCH /me/profile` | session | Partial update of name and preferences |
| `POST /me/activity/heartbeat` `{activeSeconds≤120}` | session, 6/min | Records active time; credit capped by wall-clock time since the last beat and 16 h/day |
| `GET /me/dashboard` | session | Streak (day counts at ≥5 active min), week/total minutes, 14-day series, skills |
| `GET /admin/users?q=&cursor=` | admin | Search + cursor pagination |
| `GET /admin/stats` | admin | User counts |
| `POST /admin/users/:id/roles` `{role}` | super_admin | Grant role (audited) |
| `DELETE /admin/users/:id/roles/:role` | super_admin | Revoke role; `learner` and own `super_admin` protected |
| `GET /admin/audit-log?before=` | admin | Audit trail, newest first |
| `GET /admin/health` | admin | DB kind/latency, email transport, uptime, memory |
| `GET /dev/mailbox` | public, dev only | Emails captured by the dev-outbox transport (404 in production or with SMTP) |

## Catalogue — `/api/v1` (public, published content only)
| Method & path | Purpose |
|---|---|
| `GET /catalogue` | Published categories → technologies with concept counts |
| `GET /catalogue/languages` | Programming languages (for the language switcher) |
| `GET /catalogue/technologies/:slug` | Technology with its published concepts |
| `GET /concepts/:slug` | Published lesson: levels, sections (published revisions only), implementations, objectives, prerequisites, references |
| `GET /search?q=` | Full-text + trigram (typo-tolerant) search; `q` ≥ 2 chars else 422; 60/min |

## Content admin — `/api/v1/admin/content`
Admin or super_admin unless marked *reviewer* (reviewer, admin, super_admin).

| Method & path | Purpose |
|---|---|
| `GET/POST /categories` | List / create categories |
| `GET/POST /technologies`, `PATCH /technologies/:slug` | List / create / update (incl. publish) technologies |
| `GET /languages` | Programming languages |
| `GET /concepts` *reviewer*, `POST /concepts` | List / create concepts |
| `GET /concepts/:slug` *reviewer*, `PATCH /concepts/:slug` | Editor view (all slots + open revisions) / update details, objectives, prerequisites (cycles → 422 `prerequisite_cycle`), references |
| `GET /concepts/:slug/preview` *reviewer* | Lesson as it would look with open revisions, with status per section |
| `POST /concepts/:slug/publish`, `/unpublish` | Concept visibility; publish needs ≥1 published section (`nothing_published`) |
| `POST /concepts/:slug/publish-approved` | Publish every approved revision of the concept |
| `PUT /concepts/:slug/sections/:level/:kind` `{body}` or `{notApplicableReason}` | Save a draft revision (same author's open draft is updated in place; identical content skipped) |
| `PUT /concepts/:slug/implementations/:language/:role` | Save an implementation draft |
| `GET /review-queue?status=` *reviewer* | Open revisions (in review, AI draft, approved) |
| `GET /revisions/:id` *reviewer* | Revision with its current published version |
| `POST /revisions/:id/:action` `{notes?}` *reviewer* | `submit`, `approve`, `request-changes` (notes required), `publish` (admin). Author/submitter cannot approve (`own_revision`) |
| `POST /references/check` | Run the link checker over all references |
