# Lesson authoring guide (AI-written curriculum)

Every lesson is one YAML file in `content/concepts/<slug>.yaml`, validated by the Zod schema in
`packages/shared/src/content.ts` and `apps/api/src/content/importer.ts`.

## Look at these first
- `content/concepts/rest-assured-api-testing.yaml` — Java lesson with a Maven project
- `content/concepts/test-data-management.yaml` — Python + Java, factories, exercises
- `content/concepts/jenkins-pipelines-for-testers.yaml` — tool lesson with verified pipeline files
- `content/catalogue.yaml` — the technology slugs you may use in `technologies:` (do NOT edit it)

## File shape
```yaml
slug: kebab-case-unique          # must equal the file name
title: …
summary: …                       # one or two sentences
baseDifficulty: beginner | intermediate | advanced
estMinutes: 45
technologies: [java, junit]      # slugs from catalogue.yaml only
techVersionNote: Exact versions the examples were run with.
provenance: { authorKind: ai, model: claude-opus-5-5, promptVersion: <your batch id> }
prerequisites:                   # strength is only required | recommended
  - { slug: other-lesson, strength: recommended }
objectives: { beginner: [...], intermediate: [...] }
references:                      # 3–6 official docs; isOfficial true/false
  - { url: https://…, title: …, publisher: …, isOfficial: true }
levels:
  beginner:      what_is, why_exists, analogy, simple_explanation, practical_implementation,
                 common_mistakes, exercises_beginner, interview_questions, topic_assessment
  intermediate:  internals, practical_implementation, scenarios, common_mistakes,
                 exercises_intermediate, interview_questions
```
Each section is `{ blocks: [...] }`. Block types: `paragraph {text}`, `heading {text}`, `list {items}`,
`callout {tone: note|tip|warning|danger, text}`, `code {language, caption, code}`, `table {headers, rows, caption?}`,
`steps {items: [{title, text}]}`, `exercise {prompt, solution}`, `qa {items: [{q, a}]}`.
An `advanced:` level (same section names as intermediate) is allowed for expert topics.

## YAML traps that broke files before
- Callout tone `info` does not exist — use `note`.
- Any `q:` / `prompt:` / `text:` value that contains `: ` (colon + space) or starts with a backtick, `{`, `[`, `*`, `&`, `!`, `|`, `>`, `'`, `"`, `%`, `@` must be quoted.
- In single-quoted YAML, write `''` for an apostrophe; `\"` stays literal.
- Code blocks: use `code: |` and indent the code consistently.
- Code `caption` that is a file path (e.g. `src/test/java/com/example/FooTest.java`, `pom.xml`) is treated as a real file — make it the exact path in the project.

## Validate (run from `apps/api`)
```
node C:/Users/Karthik/AppData/Local/Temp/claude/s/077307807563/scratchpad/validate.mjs .
```
It must print `all files valid`. Extract a lesson's captioned files to a folder (to run them) with:
```
node C:/Users/Karthik/AppData/Local/Temp/claude/s/077307807563/scratchpad/extract.mjs C:/Users/Karthik/Downloads/devskill-ai <slug> <out-dir>
```

## Verification standard (speed mode)
- Write every example as a real project in your own scratchpad, run it once (compile + tests pass), then embed
  exactly that code. Claimed outputs (counts, messages) must come from a real run.
- Check every library/tool version against Maven Central, PyPI or npm on the day; use the current release.
- Skip extra negative experiments unless a lesson claims a specific failure behaviour — then run that once.
- Do not check reference links one by one; the lead session checks all links before publishing.
- Original writing only — never copy text or examples from other websites. Official docs are sources and references.

## Practice systems
- Practice REST API: copy `C:/Users/Karthik/AppData/Local/Temp/claude/s/077307807563/scratchpad/b8/project/practice-api.mjs`
  (Node, no dependencies; `PORT` env var sets the port; admin / admin-pass; `/health`, `/books`, `/auth/login`, `/reset`).
  Its documentation is in `content/concepts/api-testing-fundamentals.yaml`.
- Practice web shop for UI tests: `C:/Users/Karthik/AppData/Local/Temp/claude/s/077307807563/scratchpad/web/practice-web.mjs`
  (documented in `content/concepts/selenium-introduction.yaml`).
- Use ONLY the port your brief gives you, and stop only processes you started (find the PID with `netstat -ano`).

## Rules for parallel sessions
- Write only your own lesson files. Do not edit `content/catalogue.yaml`, other lessons, or code in `apps/`/`packages/`.
- Do not run `content:import`, approve or publish — the lead session does that.
- Do not commit, branch or push.
- Finish with a short report: the slugs written, versions used, anything unverified, and any catalogue technology you needed but did not have.
