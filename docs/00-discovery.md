# 00 — Discovery: Environment, Constraints, Challenged Requirements

Date: 2026-12-05 · Status: Phase 0 draft for owner review

## 1. Repository inspection

| Item | Finding | Consequence |
|---|---|---|
| Working directory `Downloads\blindtrade_latest` | Contains only `blind_trade/` — an unrelated stock-trading app (Python backend, debug scripts). Not a git repo. | DevSkill AI gets its **own** directory: `Downloads\devskill-ai\`. Nothing in BlindTrade is reused or modified. |
| Existing DevSkill code | None. Greenfield. | No migration constraints. |

## 2. Development machine

| Tool | Present | Version / note |
|---|---|---|
| Node.js | Yes | v24.13.0 (npm 11.6.2; corepack available → pnpm) |
| Python | Yes | 3.11.9 |
| Java | Yes | JDK 21.0.3 |
| Git | Yes | 2.45.2 |
| Docker | **No** | Not installed |
| WSL | Binary present | Status could not be read (access denied from this shell) |
| PostgreSQL / Redis | **No** | Not installed |
| Go, GCC, .NET SDK | No | Irrelevant: learner code never compiles on this machine anyway |
| CPU | 16 logical cores | Fine |
| Disk | **40 GB free of 458 GB (92% used)** | Tight. Judge0 images + Postgres + node_modules + Docker VM will take 15–25 GB. |

### Consequences
1. **Docker Desktop (WSL2 backend) is a prerequisite** for Postgres, Redis and MinIO in development. Alternative: native Windows installers for Postgres 16 + Memurai/Redis — workable but drifts from production.
2. **Judge0 cannot be self-hosted on this Windows laptop in a trustworthy way.** Its `isolate` sandbox needs a real Linux host with cgroups configured as Judge0 documents; WSL2/Docker Desktop is not a supported or secure target. Options for development: (a) a small Linux VM (cloud, 2 vCPU / 4 GB, ~US$10–25/month) running Judge0 ≥ 1.13.1, or (b) the hosted Judge0 API for dev only. Production always uses (a)-style dedicated execution hosts.
3. **Free disk space** must grow before Phase 1 (target ≥ 60 GB free).

## 3. Requirements I am challenging (owner decision needed on each)

| # | Requirement as written | Problem | What I propose instead |
|---|---|---|---|
| C1 | "Every topic, 20 sections × 4 levels, thousands of topics, multi-language" | This is a content problem, not a code problem. 1,000 topics × 4 levels × 20 sections = 80,000 content blocks before language variants. AI can draft them but unverified AI text is exactly the "superficial/fabricated" content the brief forbids. | Build the engine to support it; ship **deep, verified content for a narrow slice first** (MVP = DSA core + SDET/Playwright core). Every block carries a verification status shown to learners. Expand by an AI-draft → execute → human-review pipeline. |
| C2 | "Generate unlimited practice exercises" | AI-generated coding questions with wrong expected outputs destroy trust. | Generation is a **pipeline**: AI drafts question + reference solution + tests → sandbox executes the reference → mutated/naive solutions must fail → dedupe by fingerprint → only then `verified`. Unverified items may be offered only as clearly-labelled "AI practice (unverified)", never in assessments. |
| C3 | "Continuously discover developments from the internet (YouTube, Stack Overflow, blogs …)" | Scraping violates ToS and copyright; summarising community content as fact is risky. | Only official feeds/APIs: GitHub Releases API, vendor RSS/Atom, NVD CVE API 2.0, OSV, YouTube Data API (metadata + link only), Stack Exchange API (attribution under CC BY-SA). Store short summaries + links, never full copies. Deferred to Phase 10. |
| C4 | "Highlight executing line of code in the learner's chosen language" in visualisations | Tracing arbitrary code in 6 languages is a research project (Python Tutor-scale per language). | Each algorithm is implemented **once** as an instrumented TypeScript step generator that emits tagged steps; each language's reference implementation maps tags → line numbers. Exact sync for curated algorithms; **no visualisation of arbitrary user code** in v1. |
| C5 | Certificates with "assessment integrity" | Remote exams without proctoring cannot prove who took them. | Server-side everything (question selection, timing, grading, hidden tests), randomised pools, attempt limits, cooldowns, similarity checks on code. Certificates state plainly: *"Issued by DevSkill AI on the basis of platform assessments. Not identity-proctored. Not affiliated with or equivalent to any vendor certification."* |
| C6 | 13 languages in the playground on day one | Each language needs starter templates, test harnesses, error parsing and content. | Execution supports anything Judge0 supports via config rows; **content and graded harnesses** ship for Java, Python, JavaScript, TypeScript first; C, C++, C# next; others run-only. |
| C7 | 18 career roadmaps, interview tracks for every technology | Same content-volume issue as C1. | Roadmap engine generic; MVP ships **Automation Tester → SDET** fully, plus a skeleton Java Backend roadmap to prove generality. |
| C8 | Monetisation / subscriptions in admin | Not needed to validate the product. | Keep `plans`/`usage_limits` tables for AI quota enforcement only; no billing until post-MVP. |

## 4. Assumptions (please correct if wrong)
- A1. Initial team is you + AI-assisted development. Plan sized accordingly (multi-month; MVP ≈ Phases 0–6 slice).
- A2. English-only UI initially; i18n-ready strings.
- A3. Initial audience is India-based learners (pricing/hosting region later), but nothing hard-codes that.
- A4. Anthropic Claude is the default LLM provider; provider abstraction keeps others pluggable.
- A5. You are willing to pay for: one LLM API account, one small Linux VM for Judge0, and (later) hosting. Everything else has a free tier or self-hosted option.
