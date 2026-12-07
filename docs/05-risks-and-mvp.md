# 05 — Highest-Risk Components & Recommended MVP

Version 0.1 · 2026-12-05

## 1. Risk register (ranked)
| # | Risk | Likelihood | Impact | Mitigation | Early proof (spike) |
|---|---|---|---|---|---|
| R1 | **Content volume & correctness** — the brief's content requirements dwarf the code. AI-drafted lessons/questions contain subtle errors. | High | Critical (trust) | Verification pipeline (execute every code sample, mutant-check questions, link-check references, human review gate); visible status badges; narrow MVP slice; reviewer tooling built in Phase 2, not later. | Phase 2: produce 3 pilot concepts through the full pipeline; measure reviewer minutes per concept → extrapolate real throughput. |
| R2 | **Sandbox security** of learner code | Medium | Critical | Judge0 ≥ 1.13.1 (fixes 2024 sandbox-escape CVEs) on dedicated VMs with no secrets, no egress, private network; security regression suite; patch cadence; never on app hosts. | Phase 3: run the hostile-code suite (network, fork bomb, fs escape, memory, output flood) before any public exposure. |
| R3 | **Judge0 operations** (needs real Linux host with specific cgroup setup; can't run on this Windows laptop) | High | High (blocks Phase 3) | Dev on a small cloud VM or hosted Judge0 for dev only; `FakeExecutionProvider` keeps CI independent; provider interface allows swapping to another sandbox. | Provision VM in week 1 of Phase 3. |
| R4 | **AI cost & abuse** (tutor spam, prompt injection, quota exhaustion) | Medium | High | Per-user token budgets, cached explain-again variants, cheap model tier for classification, rate limits, injection-hardened prompts (code/content as data), no tools with side effects for tutor. | Phase 6: cost per active learner measured on staging. |
| R5 | **AI hallucination in tutor** | High | High | Retrieval over verified content; citation labelling; "verify" label for general knowledge; feedback button → review queue; eval set in CI nightly. | Phase 6 offline eval set. |
| R6 | **Assessment integrity / certificate credibility** | High | Medium-High | Server-side everything; pools; limits; similarity checks; honest disclaimer; revocation. Not claiming proctoring. | Phase 9. |
| R7 | **Visualiser ↔ multi-language line sync** | Medium | Medium | Single TS generator + per-language tag maps + CI completeness check; restrict to curated algorithms. | Phase 4: Bubble + Binary search in 4 languages first. |
| R8 | **Browser-automation exercises** (Playwright/Selenium can't run in Judge0) | High | Medium (SDET priority) | MVP: learner runs locally/CI against hosted demo app, submits repo; later: isolated browser-runner service. | Phase 5 design spike. |
| R9 | **Ingestion legal/ToS** | Medium | Medium | Official APIs/feeds only, robots respected, store excerpts + links, attribution. | Phase 10. |
| R10 | **Scope creep / solo bandwidth** | High | High | Phase gates; MVP cut below; feature flags; no phase starts before previous report. | Ongoing. |
| R11 | **Local machine constraints** (no Docker, 40 GB free disk) | High | Medium | Install Docker Desktop (WSL2) and free disk to ≥ 60 GB before Phase 1; or use native Postgres/Redis installers. | Before Phase 1. |

## 2. Recommended MVP ("Learn → Run → See → Practise → Ask", for SDET and DSA learners)
**In:**
1. Accounts, onboarding, personalised dashboard (real data only).
2. DB-driven catalogue + concept engine with all 20 section types, 4 levels, language switcher, compare view, verification badges, search, admin editor + review queue.
3. Playground with secure server execution (Java, Python, JS, TS, C, C++, C#) + in-browser instant run for JS/Python; save/history/download/format; tests incl. hidden.
4. DSA Lab: 14 visualisations with code-line sync in Java/Python/JS/TS.
5. Content: **DSA core** (~25 concepts) + **SDET core** (~60 concepts: TS for testers, Playwright, API testing, Git, GitHub Actions) + hosted demo practice app.
6. AI tutor (depth selector, Explain Again, explain/debug/review code) grounded in verified content; Anthropic default + mock.
7. Practice engine: MCQ, fill-blank, predict-output, find-bug, complete-code, write-code; adaptive + spaced repetition; validated AI generation into review queue.
8. SDET roadmap with placement skip, completion %, skill-gap, next recommendation.

**Out of MVP (planned phases):** certifications (9) — deliberately after enough assessment content exists to make them meaningful; projects engine & mock interviews (8); technology intelligence (10); other 16 roadmaps and remaining language/framework content; browser-test runner; billing.

**MVP exit criteria:** 30 beta learners complete ≥ 5 concepts each; 100% of published blocks verified; zero sandbox escapes in security suite; tutor eval ≥ 90% "correct & properly labelled" on the offline set; p95 run latency < 5 s.

## 3. Decisions needed from you before Phase 1
1. **Approve the stack** (TypeScript: Next.js + NestJS + Drizzle + Postgres/pgvector + Redis/BullMQ + Judge0) or request the Python FastAPI alternative.
2. **Local infra:** install Docker Desktop (WSL2) and free ~20 GB disk — or prefer native Postgres/Redis installs.
3. **Execution for development:** small Linux cloud VM for Judge0 (recommended; which provider?) or hosted Judge0 API key for dev only.
4. **LLM provider account:** Anthropic API key (default) — any other provider you want supported first?
5. **Accept the challenged requirements** in `00-discovery.md` §3 (C1–C8), especially the narrowed MVP content and certificate wording.
6. **Project location:** `C:\Users\Karthik\Downloads\devskill-ai` as its own git repository (and whether to create a private GitHub repo for CI).
