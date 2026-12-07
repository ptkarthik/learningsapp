/**
 * Schema: Phase 1 identity (Better Auth tables + roles), learner profile, activity, audit log, dev mailbox; Phase 2 catalogue and curriculum.
 * Later phases add their own tables in new migrations (see docs/03-database-schema.md).
 * Keep this file free of relative imports so drizzle-kit can load it directly.
 */
import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  customType,
  smallint,
  uuid,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const ts = (name?: string) =>
  name ? timestamp(name, { withTimezone: true }) : timestamp({ withTimezone: true });

export const userRole = pgEnum('user_role', ['learner', 'reviewer', 'admin', 'super_admin']);
export const skillLevel = pgEnum('skill_level', ['beginner', 'intermediate', 'advanced', 'expert']);
export const explainDepth = pgEnum('explain_depth', [
  'beginner_eli5',
  'simple',
  'technical',
  'advanced',
  'interview',
  'real_world',
]);

// ---------- Better Auth core tables (property names must match Better Auth's model fields) ----------
export const users = pgTable(
  'users',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull(),
    emailVerified: boolean().notNull().default(false),
    image: text(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
  },
  (t) => [uniqueIndex('users_email_lower_idx').on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: text().primaryKey(),
    expiresAt: ts().notNull(),
    token: text().notNull().unique(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const accounts = pgTable(
  'accounts',
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: ts(),
    refreshTokenExpiresAt: ts(),
    scope: text(),
    password: text(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
);

export const verifications = pgTable(
  'verifications',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: ts().notNull(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
);

// ---------- Platform tables ----------
export const userRoles = pgTable(
  'user_roles',
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: userRole().notNull(),
    grantedBy: text(),
    grantedAt: ts().notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const learnerProfiles = pgTable('learner_profiles', {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** Career slug; Phase 7 links it to a roadmap record. */
  careerGoal: text(),
  experience: skillLevel().notNull().default('beginner'),
  /** Programming-language slug; Phase 2 links it to programming_languages. */
  preferredLanguage: text(),
  explainDepth: explainDepth().notNull().default('simple'),
  weeklyGoalMinutes: integer().notNull().default(180),
  knownSkills: jsonb().$type<{ technology: string; level: string }[]>().notNull().default([]),
  timezone: text().notNull().default('UTC'),
  onboardingCompletedAt: ts(),
  updatedAt: ts().notNull().defaultNow(),
});

/** One row per learner per local day; feeds streaks and learning hours. */
export const dailyActivity = pgTable(
  'daily_activity',
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: date({ mode: 'string' }).notNull(),
    activeSeconds: integer().notNull().default(0),
    heartbeats: integer().notNull().default(0),
    lastHeartbeatAt: ts().notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial({ mode: 'number' }).primaryKey(),
    actorId: text(),
    action: text().notNull(),
    entityType: text(),
    entityId: text(),
    diff: jsonb(),
    ip: text(),
    at: ts().notNull().defaultNow(),
  },
  (t) => [index('audit_log_at_idx').on(t.at.desc()), index('audit_log_actor_idx').on(t.actorId)],
);

/**
 * Development-only mailbox. Used when EMAIL_TRANSPORT=dev-outbox so verification and reset
 * emails can be read in the app without an SMTP server. Never written in production.
 */
export const devOutbox = pgTable('dev_outbox', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  to: text().notNull(),
  subject: text().notNull(),
  text: text().notNull(),
  html: text(),
  createdAt: ts().notNull().defaultNow(),
});

// ---------- Phase 2: catalogue & curriculum ----------
const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

export const contentStatus = pgEnum('content_status', [
  'draft',
  'ai_generated',
  'in_review',
  'verified',
  'published',
  'deprecated',
]);
export const techKind = pgEnum('tech_kind', [
  'language',
  'framework',
  'library',
  'tool',
  'platform',
  'concept_area',
]);
export const sectionKind = pgEnum('section_kind', [
  'what_is',
  'why_exists',
  'why_learn',
  'real_world_usage',
  'simple_explanation',
  'analogy',
  'internals',
  'diagram',
  'syntax_examples',
  'line_by_line',
  'practical_implementation',
  'common_mistakes',
  'debugging',
  'exercises_beginner',
  'exercises_intermediate',
  'exercises_advanced',
  'scenarios',
  'interview_questions',
  'coding_challenges',
  'topic_assessment',
]);

export const categories = pgTable('categories', {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  description: text(),
  sort: integer().notNull().default(0),
});

export const technologies = pgTable(
  'technologies',
  {
    id: uuid().primaryKey().defaultRandom(),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id),
    slug: text().notNull().unique(),
    name: text().notNull(),
    kind: techKind().notNull(),
    summary: text(),
    homepageUrl: text(),
    docsUrl: text(),
    currentVersion: text(),
    sort: integer().notNull().default(0),
    /** 'draft' | 'published' — technologies are metadata, edited directly (audited), not revisioned. */
    status: text().notNull().default('draft'),
    updatedAt: ts().notNull().defaultNow(),
    search: tsvector().generatedAlwaysAs(sql`to_tsvector('english', name || ' ' || coalesce(summary, ''))`),
  },
  (t) => [
    index('technologies_search_idx').using('gin', t.search),
    index('technologies_name_trgm_idx').using('gin', sql`${t.name} gin_trgm_ops`),
    check('technologies_status_chk', sql`${t.status} in ('draft','published')`),
  ],
);

/** Languages learners can read and (from Phase 3) run code in. Execution settings arrive with Phase 3. */
export const programmingLanguages = pgTable('programming_languages', {
  id: smallint().primaryKey().generatedAlwaysAsIdentity(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  monacoId: text().notNull(),
  fileExt: text().notNull(),
  sort: integer().notNull().default(0),
});

export const concepts = pgTable(
  'concepts',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    summary: text(),
    baseDifficulty: skillLevel().notNull(),
    estMinutes: integer(),
    techVersionNote: text(),
    status: contentStatus().notNull().default('draft'),
    lastReviewedAt: ts(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
    search: tsvector().generatedAlwaysAs(sql`to_tsvector('english', title || ' ' || coalesce(summary, ''))`),
  },
  (t) => [
    index('concepts_search_idx').using('gin', t.search),
    index('concepts_title_trgm_idx').using('gin', sql`${t.title} gin_trgm_ops`),
  ],
);

export const conceptTechnologies = pgTable(
  'concept_technologies',
  {
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    technologyId: uuid()
      .notNull()
      .references(() => technologies.id),
    isPrimary: boolean().notNull().default(false),
    sort: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.conceptId, t.technologyId] }),
    index('concept_tech_tech_idx').on(t.technologyId),
  ],
);

export const conceptPrerequisites = pgTable(
  'concept_prerequisites',
  {
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    prerequisiteId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    strength: text().notNull().default('required'),
  },
  (t) => [
    primaryKey({ columns: [t.conceptId, t.prerequisiteId] }),
    check('concept_prereq_self_chk', sql`${t.conceptId} <> ${t.prerequisiteId}`),
  ],
);

export const learningObjectives = pgTable('learning_objectives', {
  id: uuid().primaryKey().defaultRandom(),
  conceptId: uuid()
    .notNull()
    .references(() => concepts.id, { onDelete: 'cascade' }),
  level: skillLevel().notNull(),
  text: text().notNull(),
  sort: integer().notNull(),
});

/** Every reviewable content unit (sections, implementations) is versioned here. Bodies are validated JSON. */
export const contentRevisions = pgTable(
  'content_revisions',
  {
    id: uuid().primaryKey().defaultRandom(),
    entityType: text().notNull(),
    entityId: uuid().notNull(),
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    version: integer().notNull(),
    body: jsonb().notNull(),
    status: contentStatus().notNull(),
    authorKind: text().notNull(),
    authorId: text().references(() => users.id, { onDelete: 'set null' }),
    /** Who created/imported the revision (blocked from approving it). */
    submittedBy: text().references(() => users.id, { onDelete: 'set null' }),
    aiModel: text(),
    aiPromptVersion: text(),
    checks: jsonb(),
    reviewedBy: text().references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: ts(),
    reviewNotes: text(),
    publishedAt: ts(),
    createdAt: ts().notNull().defaultNow(),
    updatedAt: ts().notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('content_revisions_entity_version_idx').on(t.entityType, t.entityId, t.version),
    index('content_revisions_status_idx').on(t.status),
    index('content_revisions_concept_idx').on(t.conceptId),
    check('content_revisions_entity_chk', sql`${t.entityType} in ('section','implementation')`),
    check('content_revisions_author_chk', sql`${t.authorKind} in ('human','ai')`),
  ],
);

export const sections = pgTable(
  'sections',
  {
    id: uuid().primaryKey().defaultRandom(),
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    level: skillLevel().notNull(),
    kind: sectionKind().notNull(),
    sort: integer().notNull(),
    notApplicableReason: text(),
    publishedRevisionId: uuid().references(() => contentRevisions.id),
    openRevisionId: uuid().references(() => contentRevisions.id),
  },
  (t) => [uniqueIndex('sections_concept_level_kind_idx').on(t.conceptId, t.level, t.kind)],
);

export const implementations = pgTable(
  'implementations',
  {
    id: uuid().primaryKey().defaultRandom(),
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    languageId: smallint()
      .notNull()
      .references(() => programmingLanguages.id),
    role: text().notNull().default('reference'),
    publishedRevisionId: uuid().references(() => contentRevisions.id),
    openRevisionId: uuid().references(() => contentRevisions.id),
    /** Set by the Phase 3 verification run. Until then code is shown as "not yet executed". */
    verifiedExecutionId: uuid(),
  },
  (t) => [uniqueIndex('implementations_concept_lang_role_idx').on(t.conceptId, t.languageId, t.role)],
);

export const references = pgTable('references', {
  id: uuid().primaryKey().defaultRandom(),
  url: text().notNull().unique(),
  title: text().notNull(),
  publisher: text(),
  isOfficial: boolean().notNull().default(false),
  lastCheckedAt: ts(),
  /** HTTP status of the last link check; 0 = network error/timeout. */
  lastStatus: integer(),
});

export const conceptReferences = pgTable(
  'concept_references',
  {
    conceptId: uuid()
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    referenceId: uuid()
      .notNull()
      .references(() => references.id, { onDelete: 'cascade' }),
    sort: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.conceptId, t.referenceId] })],
);

export const schema = {
  users,
  sessions,
  accounts,
  verifications,
  userRoles,
  learnerProfiles,
  dailyActivity,
  auditLog,
  devOutbox,
  categories,
  technologies,
  programmingLanguages,
  concepts,
  conceptTechnologies,
  conceptPrerequisites,
  learningObjectives,
  contentRevisions,
  sections,
  implementations,
  references,
  conceptReferences,
};
export type Schema = typeof schema;
