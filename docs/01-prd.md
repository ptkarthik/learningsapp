# 01 — Product Requirements Document: DevSkill AI

Version 0.1 · 2026-12-05 · Owner: product/tech owner · Status: draft for review

## 1. Product statement
DevSkill AI is a learning platform where a learner goes from "I don't know this" to "I can prove I can do this": structured concept lessons at four depths, runnable code in the learner's language, interactive algorithm visualisations, an AI tutor grounded in verified lesson content, adaptive practice, real projects, and platform-issued credentials backed by server-graded assessments.

**Differentiator:** one reusable *concept model* (concept → levels → sections → language implementations → exercises → assessments) that every feature hangs off, plus an explicit *verification status* on every piece of content and AI answer. Learners always know whether something was executed and reviewed, AI-drafted, or the AI's own opinion.

## 2. Personas (primary first)
| Persona | Goal | Must-have on day one |
|---|---|---|
| **P1 Manual/Automation tester → SDET** (highest priority) | Become a hireable SDET / Senior SDET | SDET roadmap, Playwright/API testing tracks, TS/Java/Python fundamentals, real framework projects, interview prep |
| **P2 College student / fresher** | Learn programming and DSA, crack interviews | Beginner explanations, playground, DSA visualiser, practice with difficulty adaptation |
| **P3 Working developer upskilling** | Learn a new framework/language quickly | Technical/advanced depth, language comparison, skip-what-I-know roadmaps |
| P4 Senior engineer / architect | Explore system design, AI engineering | Expert-level content, design questions, mock interviews |
| A1 Content admin/reviewer | Keep curriculum correct and growing | Content editor, AI draft review queue, verification runs |

## 3. Scope by capability
Priority: **M** = MVP, **P** = post-MVP planned phase, **L** = later.

### 3.1 Accounts & personalisation (M)
- Email+password and GitHub/Google OAuth; email verification; password reset.
- Onboarding: career goal, experience level, known technologies (self-rated), preferred programming language, preferred explanation depth.
- Roles: learner, reviewer, admin, super_admin.

### 3.2 Technology catalogue (M)
- DB-driven tree: Category → Technology → Concepts. Adding a technology/category is an admin action, never a code change.
- Search across technologies, concepts, questions (Postgres full-text + trigram; typo-tolerant).
- Each technology shows: description, current tracked version, tracks, roadmap usage, last reviewed date.

### 3.3 Concept learning engine (M) — the core
Every concept has **levels** {Beginner, Intermediate, Advanced, Expert} and each level contains typed **sections** from this fixed vocabulary (a section may be omitted only with a stated reason, e.g. "no visualisation applicable"):

`what_is` · `why_exists` · `why_learn` · `real_world_usage` · `simple_explanation` · `analogy` · `internals` · `diagram` · `syntax_examples` · `line_by_line` · `practical_implementation` · `common_mistakes` · `debugging` · `exercises_beginner` · `exercises_intermediate` · `exercises_advanced` · `scenarios` · `interview_questions` · `coding_challenges` · `topic_assessment`

- Sections are structured block lists (paragraph, callout, code ref, diagram (Mermaid/SVG), visualisation embed, exercise ref, table), not free HTML.
- **Language switcher**: code-bearing blocks reference a concept *implementation*; switching language swaps implementation, line-by-line notes, complexity and runnable starter without duplicating prose.
- **Compare languages** view: side-by-side implementations with differences notes.
- **Explain Again** (AI): simpler / another analogy / another example / at a chosen depth. Generated variants are cached per (concept, level, section, variant-kind, depth) and labelled *AI-generated*.
- Every block shows status: `Verified` (executed + human-reviewed), `Reviewed`, `AI draft`, plus last-reviewed date and technology version.
- References list with official sources only flagged as such; no fabricated URLs (link-checker job).

### 3.4 Code playground (M)
- Monaco editor, syntax highlighting, formatting (Prettier for JS/TS in-browser; server formatters later), multi-file later (P).
- Run (stdin → stdout/stderr/compile output, time, memory), Submit (against visible + hidden tests), reset to starter, save, history (revisions), download.
- Instant run in browser for JS/TS (Web Worker) and Python (Pyodide) where possible; **authoritative** run and all graded submissions go through the server sandbox.
- AI: explain this code, debug this error, review my code. AI receives code + error + test results, never hidden test contents.
- Languages at MVP: Java, Python, JavaScript, TypeScript, C, C++, C# (run); graded harnesses for Java/Python/JS/TS first.

### 3.5 DSA Visual Lab (M: core set; P: full list)
- Reusable engine: step trace + renderer per structure (array bars, linked nodes, tree, graph, grid/DP table, stack/queue, hash buckets).
- Controls: play/pause, next/prev step, scrub, speed, reset, edit input (validated), random input.
- Panels: code with active line (chosen language), variables, plain-English narration per step, complexity.
- MVP set: linear search, binary search, bubble, selection, insertion, merge, quick sort, stack, queue, linked list ops, BFS, DFS, two pointers, sliding window.
- P: heaps, BST/AVL rotations, trie, DSU, Dijkstra, topological sort, DP tables, backtracking (N-Queens), recursion tree.

### 3.6 Automation Testing & SDET Academy (M: core tracks)
- Tracks map to the brief's full SDET curriculum; MVP content: TS/JS fundamentals for testers, Playwright (TS) fundamentals → POM → fixtures → parallel → CI, API testing fundamentals (HTTP, REST, auth, JSON schema) with Playwright request + REST Assured, Git basics, CI with GitHub Actions.
- Projects (guided): "Playwright framework for a demo e-commerce app", "API automation framework with schema validation". Projects run on the learner's machine/GitHub; the platform supplies starter repo, acceptance criteria, and evaluates via submitted repo + CI result + AI review (see 3.10).
- Note: browser automation cannot run inside Judge0. Playwright exercises are executed in a dedicated **browser-test runner** (P, Phase 5) or via learner's own CI.

### 3.7 AI tutor (M)
- Chat scoped to a concept (lesson context + learner level injected), or general.
- Depth selector: complete beginner / simple / technical / advanced engineering / interview-focused / real-world implementation.
- Functions: explain, follow-up, more examples, line-by-line, generate practice questions (unverified label), analyse code, explain compiler errors, suggest improvements, alternative solutions, compare approaches, quiz, recommend next topic.
- Grounding: retrieval over verified lesson content; answer marks which claims come from platform-verified material vs. model general knowledge ("Verified in lesson" / "General knowledge — verify").
- Conversation history persisted per user/concept; quotas per plan.

### 3.8 Practice & challenge engine (M: MCQ, predict-output, fill-blank, find-bug, write-code; P: design questions)
- Question types per brief; difficulties Easy/Medium/Hard/Expert.
- Every question: UUID, type, difficulty, concept mapping, validated answer, tests (code types), explanation, source, status.
- Selection: spaced repetition (FSRS) for review; adaptive difficulty from rolling accuracy; exposure tracking so a learner doesn't see the same item until the pool is exhausted or the review schedule requests it.

### 3.9 Career roadmaps & skill-gap (M: SDET roadmap; P: others)
- Roadmap = ordered milestones → items (concepts, projects, assessments), with prerequisites, estimated hours, checkpoints.
- Personalised copy per learner; skip milestones via placement quiz (not self-claim alone).
- Skill-gap: required skills (from roadmap) − demonstrated skills (from assessments/practice mastery) → ranked gap list + next recommended item.

### 3.10 Projects (P, Phase 8)
- Guided mode (step-by-step with checkpoints) and Challenge mode (requirements + acceptance criteria only).
- Evaluation: automated (tests in sandbox or learner's CI status via GitHub API) + AI rubric review; reviewer override.

### 3.11 Interview prep (P, Phase 8)
- Tracks per technology × level (junior/mid/senior/architect). Question banks reuse the question engine.
- AI mock interviewer: timed, follow-up probing, rubric scoring, improvement plan; transcripts saved.

### 3.12 Assessments & certifications (P, Phase 9)
- Certification = rule set: required modules completed, topic assessments passed, coding challenges passed, project(s) accepted, final exam ≥ configured score.
- Final exam: server-assembled from pools, timed server-side, one active attempt, attempt limit + cooldown, hidden tests, code similarity check, tab-blur telemetry (advisory only).
- Certificate: public ID, learner name, title, issue date, score, verification URL, QR code, PDF download, public verification page, revocation support, signed payload (Ed25519).
- Mandatory wording: issuer = DevSkill AI; "not affiliated with or equivalent to vendor certifications"; "not identity-proctored".

### 3.13 Technology intelligence (P, Phase 10)
- Scheduled ingestion from official feeds/APIs; classify technology + version; dedupe; AI summary (what changed, why care, example) clearly labelled; source + date always shown; types: official release / security advisory / community / tutorial / experimental.
- Dashboard with filters; notifications to learners subscribed to that technology or on related roadmaps.

### 3.14 Dashboard (M)
Overall skill score, streak, learning hours, active roadmap progress, pending lessons, practice stats, DSA progress, recent assessment scores, weak topics, recommendations, certifications (P), recent tech updates (P), project progress (P). Only real data — empty states instead of samples.

### 3.15 Admin (M: content + users + AI config; P: rest)
Technologies/categories, concepts & sections editor with revision history, AI draft review queue, question bank, verification runs, roadmaps, assessments & certifications, AI provider config & usage, ingestion sources & job monitor, execution stats, audit log, user progress view.

## 4. Non-functional requirements
| Area | Requirement |
|---|---|
| Security | Learner code never runs on API/web hosts. Sandboxed hosts: no network, CPU/memory/time/process/file-size limits, read-only base, no secrets. OWASP ASVS L2 baseline for the web app. Argon2id passwords, httpOnly SameSite cookies, CSRF protection, rate limits. |
| Privacy | Minimal PII (name, email). Data export & account deletion. AI providers called with user ID hashed, no email. |
| Performance | Lesson page TTFB < 500 ms p95 (cached); playground run result < 5 s p95 for compiled languages; visualiser 60 fps for ≤ 200 elements. |
| Availability | 99.5% for MVP; execution outage degrades to "run in browser" for JS/Python, never blocks reading. |
| Accessibility | WCAG 2.2 AA: keyboard-operable visualiser and editor, reduced-motion support, colour-blind-safe highlight palette, narration doubles as text alternative for animations. |
| Observability | Structured logs, request tracing (OpenTelemetry), error tracking, job dashboards, execution and AI cost metrics. |
| Content integrity | Every content block and question has status + provenance (human / AI model+prompt version) + reviewer + date. |

## 5. UX & design system principles
- Visual language: developer-tool aesthetic (dense but calm), not a school template. Neutral surfaces, one accent colour, semantic colours reserved for status (verified/AI draft/warning/error).
- Typography: Inter (UI), JetBrains Mono (code); 4-pt spacing grid; tokens as CSS variables with light/dark themes.
- Components: Radix primitives + Tailwind (shadcn-style, owned in repo), documented in a component gallery page.
- Layout: three-pane lesson (outline · content · tutor/playground drawer), collapsible on tablet, stacked on mobile.
- Motion: ≤ 200 ms UI transitions; visualiser speed user-controlled; `prefers-reduced-motion` respected.

## 6. Success metrics (MVP)
- Activation: % of signups completing first lesson + first run within 24 h (target 40%).
- Learning: median concepts mastered/week among active learners; practice accuracy trend.
- Retention: D7 / D30 (targets 25% / 12%).
- Trust: % of content blocks verified (target 100% in MVP slice); tutor answers flagged wrong per 1,000.
- Cost: AI + execution cost per weekly active learner.

## 7. Out of scope for v1
Live classes, forums/community, mobile native apps, payments, enterprise SSO/teams, user-generated public content, visualising arbitrary learner code, identity-proctored exams.
