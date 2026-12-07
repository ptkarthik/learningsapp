# 03 — Database Design (PostgreSQL 16)

Version 0.1 · 2026-12-05. **Implemented-schema deviations (text user ids, slug columns in learner_profiles) are listed in `reports/phase-1.md`; Phase 2 catalogue deviations (single `content_revisions` table for sections and implementations, no `technology_versions`/`tracks` yet) in `reports/phase-2.md`.** This is the logical design; Phase 1 turns it into Drizzle schema + migrations (tables are added in the phase that needs them).

Conventions: `uuid` PKs (v7, time-ordered) unless noted; `created_at/updated_at timestamptz`; soft delete only where history matters (`archived_at`); enums as Postgres enums; JSONB only for genuinely document-shaped data (content blocks, configs), validated by Zod in `packages/shared` before write. Extensions: `pgvector`, `pg_trgm`, `citext`.

## 1. Entity overview
```mermaid
erDiagram
  users ||--|| learner_profiles : has
  categories ||--o{ technologies : groups
  technologies }o--o{ concepts : covers
  concepts ||--o{ concept_levels : "4 levels"
  concept_levels ||--o{ sections : "≤20"
  sections }o--|| content_revisions : "published rev"
  concepts ||--o{ implementations : "per language"
  programming_languages ||--o{ implementations : ""
  concepts ||--o{ visualizations : ""
  concepts ||--o{ questions : ""
  questions ||--o{ question_tests : ""
  users ||--o{ attempts : ""
  users ||--o{ executions : ""
  roadmaps ||--o{ roadmap_versions : ""
  roadmap_versions ||--o{ milestones : ""
  milestones ||--o{ milestone_items : ""
  users ||--o{ user_roadmaps : ""
  certifications ||--o{ certification_requirements : ""
  users ||--o{ certificates : earns
  assessments ||--o{ assessment_attempts : ""
```

## 2. DDL

### 2.1 Identity
```sql
CREATE TYPE user_role AS ENUM ('learner','reviewer','admin','super_admin');
CREATE TYPE explain_depth AS ENUM ('beginner_eli5','simple','technical','advanced','interview','real_world');
CREATE TYPE skill_level AS ENUM ('beginner','intermediate','advanced','expert');

CREATE TABLE users (
  id uuid PRIMARY KEY, email citext UNIQUE NOT NULL, email_verified boolean NOT NULL DEFAULT false,
  name text NOT NULL, image_url text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz);
-- Better Auth managed: accounts (oauth/password hash), sessions, verification tokens
CREATE TABLE user_roles (user_id uuid REFERENCES users ON DELETE CASCADE, role user_role, PRIMARY KEY (user_id, role));
CREATE TABLE learner_profiles (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  career_goal_roadmap_id uuid, experience skill_level NOT NULL DEFAULT 'beginner',
  preferred_language_id smallint, explain_depth explain_depth NOT NULL DEFAULT 'simple',
  weekly_goal_minutes int NOT NULL DEFAULT 180, timezone text NOT NULL DEFAULT 'UTC',
  onboarding_completed_at timestamptz);
CREATE TABLE audit_log (id bigserial PRIMARY KEY, actor_id uuid, action text NOT NULL, entity_type text, entity_id text,
  diff jsonb, ip inet, at timestamptz NOT NULL DEFAULT now());
```

### 2.2 Catalogue
```sql
CREATE TYPE tech_kind AS ENUM ('language','framework','library','tool','platform','concept_area');
CREATE TABLE categories (id uuid PRIMARY KEY, parent_id uuid REFERENCES categories, slug text UNIQUE NOT NULL,
  name text NOT NULL, description text, sort int NOT NULL DEFAULT 0, icon text);
CREATE TABLE technologies (id uuid PRIMARY KEY, category_id uuid NOT NULL REFERENCES categories, slug text UNIQUE NOT NULL,
  name text NOT NULL, kind tech_kind NOT NULL, summary text, homepage_url text, docs_url text,
  current_version text, status text NOT NULL DEFAULT 'draft', last_reviewed_at timestamptz,
  search tsvector GENERATED ALWAYS AS (to_tsvector('english', name || ' ' || coalesce(summary,''))) STORED);
CREATE INDEX ON technologies USING gin(search); CREATE INDEX ON technologies USING gin(name gin_trgm_ops);
CREATE TABLE technology_versions (id uuid PRIMARY KEY, technology_id uuid REFERENCES technologies, version text NOT NULL,
  released_on date, eol_on date, is_lts boolean DEFAULT false, source_url text, UNIQUE (technology_id, version));
-- languages learners can write/run code in
CREATE TABLE programming_languages (id smallserial PRIMARY KEY, technology_id uuid REFERENCES technologies,
  slug text UNIQUE NOT NULL, display_name text NOT NULL, monaco_id text NOT NULL, file_ext text NOT NULL,
  exec_provider text NOT NULL DEFAULT 'judge0', exec_provider_lang_id text, exec_version_label text,
  exec_limits jsonb NOT NULL,           -- {cpuSec, wallSec, memoryKb, maxProcesses, maxFileKb}
  browser_runner text,                  -- 'js-worker' | 'pyodide' | null
  starter_template text, harness_template text, enabled boolean NOT NULL DEFAULT false);
```

### 2.3 Curriculum
```sql
CREATE TYPE content_status AS ENUM ('draft','ai_generated','in_review','verified','published','deprecated');
CREATE TYPE section_kind AS ENUM ('what_is','why_exists','why_learn','real_world_usage','simple_explanation','analogy',
  'internals','diagram','syntax_examples','line_by_line','practical_implementation','common_mistakes','debugging',
  'exercises_beginner','exercises_intermediate','exercises_advanced','scenarios','interview_questions',
  'coding_challenges','topic_assessment');

CREATE TABLE concepts (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL, summary text,
  base_difficulty skill_level NOT NULL, est_minutes int, has_visualization boolean DEFAULT false,
  status content_status NOT NULL DEFAULT 'draft', last_reviewed_at timestamptz, tech_version_note text,
  search tsvector GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || coalesce(summary,''))) STORED);
CREATE INDEX ON concepts USING gin(search);
CREATE TABLE concept_technologies (concept_id uuid REFERENCES concepts ON DELETE CASCADE,
  technology_id uuid REFERENCES technologies, is_primary boolean DEFAULT false, PRIMARY KEY (concept_id, technology_id));
CREATE TABLE concept_prerequisites (concept_id uuid REFERENCES concepts ON DELETE CASCADE,
  prerequisite_id uuid REFERENCES concepts, strength text NOT NULL DEFAULT 'required', -- required|recommended
  PRIMARY KEY (concept_id, prerequisite_id), CHECK (concept_id <> prerequisite_id));
CREATE TABLE learning_objectives (id uuid PRIMARY KEY, concept_id uuid REFERENCES concepts ON DELETE CASCADE,
  level skill_level NOT NULL, text text NOT NULL, sort int NOT NULL);

-- every editable content unit is versioned in one revisions table
CREATE TABLE content_revisions (id uuid PRIMARY KEY, entity_type text NOT NULL, entity_id uuid NOT NULL,
  version int NOT NULL, body jsonb NOT NULL, status content_status NOT NULL,
  author_kind text NOT NULL,                -- human|ai
  author_id uuid, ai_model text, ai_prompt_version text,
  checks jsonb,                             -- automated verification results
  reviewed_by uuid REFERENCES users, reviewed_at timestamptz, review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (entity_type, entity_id, version));
CREATE TABLE sections (id uuid PRIMARY KEY, concept_id uuid NOT NULL REFERENCES concepts ON DELETE CASCADE,
  level skill_level NOT NULL, kind section_kind NOT NULL, sort int NOT NULL,
  not_applicable_reason text,               -- explicit omission
  published_revision_id uuid REFERENCES content_revisions, draft_revision_id uuid REFERENCES content_revisions,
  UNIQUE (concept_id, level, kind));

CREATE TABLE implementations (id uuid PRIMARY KEY, concept_id uuid NOT NULL REFERENCES concepts ON DELETE CASCADE,
  language_id smallint NOT NULL REFERENCES programming_languages, role text NOT NULL DEFAULT 'reference', -- reference|iterative|recursive|optimised…
  code text NOT NULL, line_notes jsonb NOT NULL DEFAULT '[]',   -- [{lines:[3,4], note:"…", level:"beginner"}]
  time_complexity text, space_complexity text, sample_stdin text, expected_stdout text,
  language_notes text,                      -- idioms/differences for comparison view
  status content_status NOT NULL DEFAULT 'draft', verified_execution_id uuid, last_reviewed_at timestamptz,
  UNIQUE (concept_id, language_id, role));

CREATE TABLE references_ (id uuid PRIMARY KEY, url text UNIQUE NOT NULL, title text NOT NULL, publisher text,
  is_official boolean NOT NULL DEFAULT false, last_checked_at timestamptz, last_status int);
CREATE TABLE concept_references (concept_id uuid REFERENCES concepts ON DELETE CASCADE, reference_id uuid REFERENCES references_,
  PRIMARY KEY (concept_id, reference_id));

-- tracks/courses = ordered concept lists inside a technology
CREATE TABLE tracks (id uuid PRIMARY KEY, technology_id uuid REFERENCES technologies, slug text UNIQUE NOT NULL,
  title text NOT NULL, description text, level skill_level, status content_status NOT NULL DEFAULT 'draft');
CREATE TABLE track_items (track_id uuid REFERENCES tracks ON DELETE CASCADE, sort int, concept_id uuid REFERENCES concepts,
  PRIMARY KEY (track_id, sort));

-- cached AI "explain again" variants
CREATE TABLE explanation_variants (id uuid PRIMARY KEY, section_id uuid REFERENCES sections ON DELETE CASCADE,
  variant text NOT NULL, depth explain_depth NOT NULL, language_id smallint, body jsonb NOT NULL,
  ai_model text NOT NULL, prompt_version text NOT NULL, source_revision_id uuid NOT NULL, flagged_count int DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE (section_id, variant, depth, language_id, source_revision_id));

-- retrieval for tutor (only verified/published content is chunked)
CREATE TABLE content_chunks (id uuid PRIMARY KEY, source_type text NOT NULL, source_id uuid NOT NULL,
  revision_id uuid, concept_id uuid, technology_id uuid, chunk text NOT NULL, embedding vector(1024) NOT NULL,
  embedding_model text NOT NULL);
CREATE INDEX ON content_chunks USING hnsw (embedding vector_cosine_ops);
```

### 2.4 Visualisation
```sql
CREATE TABLE visualizations (id uuid PRIMARY KEY, concept_id uuid REFERENCES concepts, engine_key text UNIQUE NOT NULL, -- 'sort.bubble'
  structure text NOT NULL,                  -- array|linked_list|tree|graph|grid|stack_queue|hash
  input_schema jsonb NOT NULL, default_input jsonb NOT NULL, time_complexity jsonb, space_complexity text,
  status content_status NOT NULL DEFAULT 'draft');
CREATE TABLE visualization_line_maps (visualization_id uuid REFERENCES visualizations ON DELETE CASCADE,
  implementation_id uuid REFERENCES implementations ON DELETE CASCADE,
  tag_lines jsonb NOT NULL,                 -- {"compare":[5], "swap":[6,7,8]}
  PRIMARY KEY (visualization_id, implementation_id));
```

### 2.5 Execution & playground
```sql
CREATE TYPE exec_purpose AS ENUM ('run','submit','verify','assessment','project');
CREATE TYPE exec_status AS ENUM ('queued','running','accepted','wrong_answer','compile_error','runtime_error',
  'time_limit','memory_limit','output_limit','internal_error');
CREATE TABLE executions (id uuid PRIMARY KEY, user_id uuid REFERENCES users, language_id smallint NOT NULL REFERENCES programming_languages,
  purpose exec_purpose NOT NULL, source_sha256 bytea NOT NULL, source text NOT NULL, stdin text,
  status exec_status NOT NULL, stdout text, stderr text, compile_output text, exit_code int,
  time_ms int, memory_kb int, provider text NOT NULL, provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz);
CREATE INDEX ON executions (user_id, created_at DESC);
CREATE TABLE code_snippets (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL, language_id smallint NOT NULL, concept_id uuid, question_id uuid,
  current_source text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE snippet_revisions (id bigserial PRIMARY KEY, snippet_id uuid REFERENCES code_snippets ON DELETE CASCADE,
  source text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
```

### 2.6 Practice
```sql
CREATE TYPE question_type AS ENUM ('mcq','multi_select','fill_blank','predict_output','find_bug','debug_code',
  'complete_code','write_code','optimise','scenario','design');
CREATE TYPE difficulty AS ENUM ('easy','medium','hard','expert');
CREATE TABLE questions (id uuid PRIMARY KEY, type question_type NOT NULL, difficulty difficulty NOT NULL,
  concept_id uuid NOT NULL REFERENCES concepts, secondary_concept_ids uuid[] DEFAULT '{}',
  prompt jsonb NOT NULL,                    -- blocks shown to learner
  answer_key jsonb NOT NULL,                -- NEVER serialised to clients
  explanation jsonb, rubric jsonb,          -- rubric for design/scenario (AI+human grading)
  language_ids smallint[],                  -- null = language-agnostic
  fingerprint bytea NOT NULL,               -- normalised hash for dedupe
  source text NOT NULL,                     -- human|ai|imported
  status content_status NOT NULL DEFAULT 'draft', pools text[] DEFAULT '{}', -- e.g. {'practice','assessment:java-fund-final'}
  irt_difficulty real, times_served int DEFAULT 0, times_correct int DEFAULT 0,
  created_at timestamptz DEFAULT now(), UNIQUE (fingerprint));
CREATE INDEX ON questions (concept_id, status, difficulty);
CREATE TABLE question_tests (id uuid PRIMARY KEY, question_id uuid REFERENCES questions ON DELETE CASCADE,
  stdin text, expected_stdout text, checker text DEFAULT 'exact', -- exact|trimmed|float_tol|custom
  is_hidden boolean NOT NULL, weight real NOT NULL DEFAULT 1, sort int NOT NULL);
CREATE TABLE question_starters (question_id uuid REFERENCES questions ON DELETE CASCADE, language_id smallint,
  starter_code text NOT NULL, reference_solution text NOT NULL, PRIMARY KEY (question_id, language_id));
CREATE TABLE attempts (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES questions, context text NOT NULL, -- practice|lesson|review|interview
  response jsonb NOT NULL, execution_ids uuid[], score real NOT NULL, is_correct boolean NOT NULL,
  hints_used int DEFAULT 0, duration_ms int, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON attempts (user_id, created_at DESC);
CREATE TABLE review_cards (user_id uuid REFERENCES users ON DELETE CASCADE, question_id uuid REFERENCES questions,
  stability real, difficulty real, due_at timestamptz NOT NULL, reps int DEFAULT 0, lapses int DEFAULT 0,
  last_review_at timestamptz, PRIMARY KEY (user_id, question_id));
CREATE INDEX ON review_cards (user_id, due_at);
```

### 2.7 Progress & analytics
```sql
CREATE TABLE concept_mastery (user_id uuid REFERENCES users ON DELETE CASCADE, concept_id uuid REFERENCES concepts,
  level skill_level NOT NULL, mastery real NOT NULL DEFAULT 0,        -- 0..1
  sections_completed int DEFAULT 0, status text NOT NULL DEFAULT 'not_started', last_activity_at timestamptz,
  PRIMARY KEY (user_id, concept_id, level));
-- append-only event stream; partitioned monthly
CREATE TABLE learning_events (id bigserial, user_id uuid NOT NULL, kind text NOT NULL, -- section_viewed|run|attempt|viz_played|tutor_msg…
  entity_type text, entity_id uuid, payload jsonb, active_seconds int DEFAULT 0, at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, at)) PARTITION BY RANGE (at);
CREATE TABLE daily_activity (user_id uuid, day date, active_seconds int, events int, PRIMARY KEY (user_id, day)); -- streaks/hours
```

### 2.8 Roadmaps & skills
```sql
CREATE TABLE skills (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL, technology_id uuid);
CREATE TABLE concept_skills (concept_id uuid REFERENCES concepts, skill_id uuid REFERENCES skills, weight real DEFAULT 1,
  PRIMARY KEY (concept_id, skill_id));
CREATE TABLE roadmaps (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL, career text NOT NULL,
  description text, status content_status NOT NULL DEFAULT 'draft', current_version_id uuid);
CREATE TABLE roadmap_versions (id uuid PRIMARY KEY, roadmap_id uuid REFERENCES roadmaps ON DELETE CASCADE,
  version int NOT NULL, prerequisites jsonb, published_at timestamptz, UNIQUE (roadmap_id, version));
CREATE TABLE milestones (id uuid PRIMARY KEY, roadmap_version_id uuid REFERENCES roadmap_versions ON DELETE CASCADE,
  sort int NOT NULL, title text NOT NULL, description text, level skill_level, est_hours int,
  checkpoint_assessment_id uuid);
CREATE TABLE milestone_items (id uuid PRIMARY KEY, milestone_id uuid REFERENCES milestones ON DELETE CASCADE,
  sort int NOT NULL, item_type text NOT NULL,       -- concept|track|project|assessment
  item_id uuid NOT NULL, required boolean NOT NULL DEFAULT true);
CREATE TABLE milestone_skills (milestone_id uuid REFERENCES milestones ON DELETE CASCADE, skill_id uuid REFERENCES skills,
  target_level skill_level NOT NULL, PRIMARY KEY (milestone_id, skill_id));
CREATE TABLE user_roadmaps (id uuid PRIMARY KEY, user_id uuid REFERENCES users ON DELETE CASCADE,
  roadmap_version_id uuid REFERENCES roadmap_versions, started_at timestamptz DEFAULT now(),
  skipped_milestone_ids uuid[] DEFAULT '{}', skip_evidence jsonb, target_date date, archived_at timestamptz);
CREATE TABLE user_skill_levels (user_id uuid REFERENCES users ON DELETE CASCADE, skill_id uuid REFERENCES skills,
  self_rated skill_level, demonstrated real NOT NULL DEFAULT 0, evidence jsonb, updated_at timestamptz,
  PRIMARY KEY (user_id, skill_id));
```

### 2.9 Projects & interviews
```sql
CREATE TABLE projects (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL, technology_ids uuid[],
  difficulty difficulty, modes text[] NOT NULL DEFAULT '{guided,challenge}', brief jsonb NOT NULL,
  objectives jsonb, architecture_diagram text, starter_repo_url text, acceptance_criteria jsonb NOT NULL,
  testing_requirements jsonb, evaluation_rubric jsonb NOT NULL, status content_status NOT NULL DEFAULT 'draft');
CREATE TABLE project_steps (id uuid PRIMARY KEY, project_id uuid REFERENCES projects ON DELETE CASCADE,
  sort int NOT NULL, title text NOT NULL, body jsonb NOT NULL, checkpoint jsonb);
CREATE TABLE project_submissions (id uuid PRIMARY KEY, project_id uuid REFERENCES projects, user_id uuid REFERENCES users ON DELETE CASCADE,
  mode text NOT NULL, repo_url text, commit_sha text, artifact_key text, ci_status jsonb, automated_results jsonb,
  ai_review jsonb, reviewer_id uuid, score real, status text NOT NULL DEFAULT 'submitted', created_at timestamptz DEFAULT now());
CREATE TABLE interview_tracks (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, technology_id uuid, career text,
  level text NOT NULL, blueprint jsonb NOT NULL);       -- junior|mid|senior|architect
CREATE TABLE mock_interviews (id uuid PRIMARY KEY, user_id uuid REFERENCES users ON DELETE CASCADE,
  track_id uuid REFERENCES interview_tracks, transcript jsonb NOT NULL DEFAULT '[]', evaluation jsonb,
  started_at timestamptz DEFAULT now(), ended_at timestamptz);
```

### 2.10 Assessments & certification
```sql
CREATE TABLE assessments (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, kind text NOT NULL,  -- topic|checkpoint|final
  title text NOT NULL, blueprint jsonb NOT NULL,          -- [{pool, concept_ids, type, difficulty, count, points}]
  time_limit_sec int NOT NULL, pass_score real NOT NULL, max_attempts int, cooldown_hours int DEFAULT 24,
  tutor_allowed boolean NOT NULL DEFAULT false, status content_status NOT NULL DEFAULT 'draft');
CREATE TABLE assessment_attempts (id uuid PRIMARY KEY, assessment_id uuid REFERENCES assessments, user_id uuid REFERENCES users,
  seed bigint NOT NULL, question_ids uuid[] NOT NULL, started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL, submitted_at timestamptz, score real, passed boolean,
  status text NOT NULL DEFAULT 'in_progress',             -- in_progress|submitted|expired|voided
  integrity_signals jsonb DEFAULT '{}', review_status text);
CREATE UNIQUE INDEX one_active_attempt ON assessment_attempts (assessment_id, user_id) WHERE status = 'in_progress';
CREATE TABLE assessment_responses (attempt_id uuid REFERENCES assessment_attempts ON DELETE CASCADE, question_id uuid,
  response jsonb, execution_ids uuid[], score real, graded_at timestamptz, answered_at timestamptz NOT NULL,
  PRIMARY KEY (attempt_id, question_id));
CREATE TABLE certifications (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL, description text,
  pass_score real NOT NULL, validity_months int, status content_status NOT NULL DEFAULT 'draft');
CREATE TABLE certification_requirements (id uuid PRIMARY KEY, certification_id uuid REFERENCES certifications ON DELETE CASCADE,
  kind text NOT NULL,                                     -- track_completed|assessment_passed|challenges_passed|project_accepted|final_exam
  ref_id uuid, min_score real, count int);
CREATE TABLE certificates (id uuid PRIMARY KEY, public_id text UNIQUE NOT NULL,   -- e.g. DSA-7KQ2-M9XW (random, non-sequential)
  certification_id uuid REFERENCES certifications, user_id uuid REFERENCES users,
  learner_name text NOT NULL, title_snapshot text NOT NULL, score real NOT NULL, issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz, evidence jsonb NOT NULL,        -- attempt ids, submission ids
  signature bytea NOT NULL, signing_key_id text NOT NULL, pdf_key text,
  revoked_at timestamptz, revocation_reason text);
```

### 2.11 AI
```sql
CREATE TABLE ai_providers (id uuid PRIMARY KEY, name text UNIQUE NOT NULL, kind text NOT NULL, -- anthropic|openai_compat|mock
  base_url text, credentials_encrypted bytea, model_map jsonb NOT NULL,  -- {"tutor":"…","cheap":"…","eval":"…"}
  enabled boolean NOT NULL DEFAULT false, priority int NOT NULL DEFAULT 100);
CREATE TABLE ai_conversations (id uuid PRIMARY KEY, user_id uuid REFERENCES users ON DELETE CASCADE,
  concept_id uuid, mode text NOT NULL, depth explain_depth, title text, created_at timestamptz DEFAULT now());
CREATE TABLE ai_messages (id uuid PRIMARY KEY, conversation_id uuid REFERENCES ai_conversations ON DELETE CASCADE,
  role text NOT NULL, content text NOT NULL, cited_chunk_ids uuid[], provider text, model text,
  input_tokens int, output_tokens int, cost_micros bigint, feedback smallint, created_at timestamptz DEFAULT now());
CREATE TABLE ai_usage_daily (user_id uuid, day date, tokens_in bigint DEFAULT 0, tokens_out bigint DEFAULT 0,
  cost_micros bigint DEFAULT 0, PRIMARY KEY (user_id, day));
CREATE TABLE plans (id text PRIMARY KEY, name text, limits jsonb NOT NULL); -- {tutorTokensPerDay, runsPerHour…}
```

### 2.12 Technology intelligence
```sql
CREATE TABLE intel_sources (id uuid PRIMARY KEY, name text NOT NULL, kind text NOT NULL,  -- rss|github_releases|nvd|osv|youtube|stackexchange
  url text NOT NULL, technology_id uuid, trust text NOT NULL,                              -- official|vendor_blog|community
  poll_interval_min int NOT NULL DEFAULT 360, enabled boolean DEFAULT true, etag text, last_modified text,
  last_polled_at timestamptz, last_error text, terms_note text);
CREATE TABLE intel_items (id uuid PRIMARY KEY, source_id uuid REFERENCES intel_sources, external_id text NOT NULL,
  canonical_url text NOT NULL, title text NOT NULL, published_at timestamptz, excerpt text, content_hash bytea,
  simhash bigint, fetched_at timestamptz DEFAULT now(), UNIQUE (source_id, external_id));
CREATE TABLE tech_updates (id uuid PRIMARY KEY, item_id uuid REFERENCES intel_items, technology_id uuid REFERENCES technologies,
  affected_versions text[], update_type text NOT NULL,     -- official_release|security|deprecation|community|tutorial|experimental
  severity text, summary_simple text, what_changed text, why_care text, example jsonb,
  ai_model text, status content_status NOT NULL DEFAULT 'ai_generated', cluster_id uuid, published_at timestamptz);
CREATE TABLE user_subscriptions (user_id uuid REFERENCES users ON DELETE CASCADE, technology_id uuid REFERENCES technologies,
  PRIMARY KEY (user_id, technology_id));
CREATE TABLE notifications (id uuid PRIMARY KEY, user_id uuid REFERENCES users ON DELETE CASCADE, kind text,
  payload jsonb, read_at timestamptz, created_at timestamptz DEFAULT now());
```

### 2.13 Operations
```sql
CREATE TABLE job_runs (id uuid PRIMARY KEY, queue text NOT NULL, job_name text NOT NULL, status text NOT NULL,
  started_at timestamptz, finished_at timestamptz, attempts int, error text, stats jsonb);
CREATE TABLE outbox (id bigserial PRIMARY KEY, topic text NOT NULL, payload jsonb NOT NULL,
  created_at timestamptz DEFAULT now(), dispatched_at timestamptz);
CREATE TABLE feature_flags (key text PRIMARY KEY, enabled boolean, rules jsonb);
```

## 3. Notes on design choices
- **One revisions table** gives a uniform review queue and audit trail for sections, implementations, questions, projects, roadmaps.
- **`answer_key` and hidden tests** live in columns/tables that DTO mappers never expose; an integration test asserts no learner endpoint ever serialises them.
- **Scale**: largest tables are `learning_events`, `executions`, `attempts` — partitioned/time-indexed; `executions.source` can move to object storage after 90 days.
- **Search**: generated `tsvector` + trigram indexes on catalogue entities; questions searchable in admin only.
- **Embedding dimension (1024)** is provisional until the embedding model is chosen; stored with `embedding_model` so re-embedding is a background job.
