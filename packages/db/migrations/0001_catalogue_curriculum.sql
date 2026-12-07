CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."content_status" AS ENUM('draft', 'ai_generated', 'in_review', 'verified', 'published', 'deprecated');--> statement-breakpoint
CREATE TYPE "public"."section_kind" AS ENUM('what_is', 'why_exists', 'why_learn', 'real_world_usage', 'simple_explanation', 'analogy', 'internals', 'diagram', 'syntax_examples', 'line_by_line', 'practical_implementation', 'common_mistakes', 'debugging', 'exercises_beginner', 'exercises_intermediate', 'exercises_advanced', 'scenarios', 'interview_questions', 'coding_challenges', 'topic_assessment');--> statement-breakpoint
CREATE TYPE "public"."tech_kind" AS ENUM('language', 'framework', 'library', 'tool', 'platform', 'concept_area');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "concept_prerequisites" (
	"concept_id" uuid NOT NULL,
	"prerequisite_id" uuid NOT NULL,
	"strength" text DEFAULT 'required' NOT NULL,
	CONSTRAINT "concept_prerequisites_concept_id_prerequisite_id_pk" PRIMARY KEY("concept_id","prerequisite_id"),
	CONSTRAINT "concept_prereq_self_chk" CHECK ("concept_prerequisites"."concept_id" <> "concept_prerequisites"."prerequisite_id")
);
--> statement-breakpoint
CREATE TABLE "concept_references" (
	"concept_id" uuid NOT NULL,
	"reference_id" uuid NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "concept_references_concept_id_reference_id_pk" PRIMARY KEY("concept_id","reference_id")
);
--> statement-breakpoint
CREATE TABLE "concept_technologies" (
	"concept_id" uuid NOT NULL,
	"technology_id" uuid NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "concept_technologies_concept_id_technology_id_pk" PRIMARY KEY("concept_id","technology_id")
);
--> statement-breakpoint
CREATE TABLE "concepts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"base_difficulty" "skill_level" NOT NULL,
	"est_minutes" integer,
	"tech_version_note" text,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || coalesce(summary, ''))) STORED,
	CONSTRAINT "concepts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "content_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"body" jsonb NOT NULL,
	"status" "content_status" NOT NULL,
	"author_kind" text NOT NULL,
	"author_id" text,
	"submitted_by" text,
	"ai_model" text,
	"ai_prompt_version" text,
	"checks" jsonb,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"review_notes" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_revisions_entity_chk" CHECK ("content_revisions"."entity_type" in ('section','implementation')),
	CONSTRAINT "content_revisions_author_chk" CHECK ("content_revisions"."author_kind" in ('human','ai'))
);
--> statement-breakpoint
CREATE TABLE "implementations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"language_id" smallint NOT NULL,
	"role" text DEFAULT 'reference' NOT NULL,
	"published_revision_id" uuid,
	"open_revision_id" uuid,
	"verified_execution_id" uuid
);
--> statement-breakpoint
CREATE TABLE "learning_objectives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"level" "skill_level" NOT NULL,
	"text" text NOT NULL,
	"sort" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "programming_languages" (
	"id" smallint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "programming_languages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 32767 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"monaco_id" text NOT NULL,
	"file_ext" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "programming_languages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"publisher" text,
	"is_official" boolean DEFAULT false NOT NULL,
	"last_checked_at" timestamp with time zone,
	"last_status" integer,
	CONSTRAINT "references_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"level" "skill_level" NOT NULL,
	"kind" "section_kind" NOT NULL,
	"sort" integer NOT NULL,
	"not_applicable_reason" text,
	"published_revision_id" uuid,
	"open_revision_id" uuid
);
--> statement-breakpoint
CREATE TABLE "technologies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" "tech_kind" NOT NULL,
	"summary" text,
	"homepage_url" text,
	"docs_url" text,
	"current_version" text,
	"sort" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', name || ' ' || coalesce(summary, ''))) STORED,
	CONSTRAINT "technologies_slug_unique" UNIQUE("slug"),
	CONSTRAINT "technologies_status_chk" CHECK ("technologies"."status" in ('draft','published'))
);
--> statement-breakpoint
ALTER TABLE "concept_prerequisites" ADD CONSTRAINT "concept_prerequisites_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_prerequisites" ADD CONSTRAINT "concept_prerequisites_prerequisite_id_concepts_id_fk" FOREIGN KEY ("prerequisite_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_references" ADD CONSTRAINT "concept_references_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_references" ADD CONSTRAINT "concept_references_reference_id_references_id_fk" FOREIGN KEY ("reference_id") REFERENCES "public"."references"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_technologies" ADD CONSTRAINT "concept_technologies_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_technologies" ADD CONSTRAINT "concept_technologies_technology_id_technologies_id_fk" FOREIGN KEY ("technology_id") REFERENCES "public"."technologies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementations" ADD CONSTRAINT "implementations_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementations" ADD CONSTRAINT "implementations_language_id_programming_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."programming_languages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementations" ADD CONSTRAINT "implementations_published_revision_id_content_revisions_id_fk" FOREIGN KEY ("published_revision_id") REFERENCES "public"."content_revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementations" ADD CONSTRAINT "implementations_open_revision_id_content_revisions_id_fk" FOREIGN KEY ("open_revision_id") REFERENCES "public"."content_revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_objectives" ADD CONSTRAINT "learning_objectives_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_published_revision_id_content_revisions_id_fk" FOREIGN KEY ("published_revision_id") REFERENCES "public"."content_revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_open_revision_id_content_revisions_id_fk" FOREIGN KEY ("open_revision_id") REFERENCES "public"."content_revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technologies" ADD CONSTRAINT "technologies_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "concept_tech_tech_idx" ON "concept_technologies" USING btree ("technology_id");--> statement-breakpoint
CREATE INDEX "concepts_search_idx" ON "concepts" USING gin ("search");--> statement-breakpoint
CREATE INDEX "concepts_title_trgm_idx" ON "concepts" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "content_revisions_entity_version_idx" ON "content_revisions" USING btree ("entity_type","entity_id","version");--> statement-breakpoint
CREATE INDEX "content_revisions_status_idx" ON "content_revisions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "content_revisions_concept_idx" ON "content_revisions" USING btree ("concept_id");--> statement-breakpoint
CREATE UNIQUE INDEX "implementations_concept_lang_role_idx" ON "implementations" USING btree ("concept_id","language_id","role");--> statement-breakpoint
CREATE UNIQUE INDEX "sections_concept_level_kind_idx" ON "sections" USING btree ("concept_id","level","kind");--> statement-breakpoint
CREATE INDEX "technologies_search_idx" ON "technologies" USING gin ("search");--> statement-breakpoint
CREATE INDEX "technologies_name_trgm_idx" ON "technologies" USING gin ("name" gin_trgm_ops);