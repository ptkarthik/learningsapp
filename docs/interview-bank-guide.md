# Interview question banks — authoring guide

The user (a QA engineer preparing for QA / SDET / test-architect interviews in about four months) wants the most-asked
interview questions for every technology, with model answers, inside the app. Read `docs/lesson-authoring-guide.md`
first for format, YAML traps, the validator and the rules for parallel sessions. This file adds the bank rules.

## Shape
- One lesson = one sub-topic with **40–60 questions**. Slug: `<tech>-interview-<subtopic>` (e.g.
  `java-interview-collections`). Title: `<Tech> Interview Questions: <Subtopic>`.
- `technologies:` the tech's catalogue slug first (e.g. `[java]`), `baseDifficulty: intermediate`, `estMinutes` about
  1 minute per question, `promptVersion: iq-1`, 2–4 official references.
- Sections are optional; a level can hold only what it needs. Use:
  - `beginner.simple_explanation`: 3–6 bullets — what interviewers check in this area and how to answer (structure,
    example from QA work).
  - `beginner.interview_questions`: the fresher/junior questions.
  - `intermediate.interview_questions`: 2–5 years experience questions.
  - `advanced.interview_questions`: senior / lead / architect questions, scenario and design questions.
- Block type `qa`: at most **30 items per block** (use several blocks; a `heading` block before each group is fine).
  `q` ≤ 1000 chars, `a` ≤ 6000 chars.
- Answers: what a strong candidate says, in plain English, 3–10 sentences; add a short code snippet (as markdown
  inline code or a fenced block inside the answer text) when the question is about code or output; finish with a
  "QA angle" or "Follow-up they may ask" line where useful. Output-prediction questions must show the exact output.
- Mark the very common ones by starting the question with `★ ` (most-asked).
- No duplicates across lessons of the same tech; check existing `sdet-interview-*` lessons and avoid repeating them.

## Speed rule (user's instruction)
Content first; auditing comes later. Do not spend time running every snippet. Do run the validator on every file.
Be accurate: if you are not sure of a fact or a version, leave it out rather than guess. Original wording only.
