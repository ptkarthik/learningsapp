/**
 * Curriculum content model shared by the API (validation), the import CLI and the web renderer.
 * A concept has four levels; each level has up to 20 typed sections; each section is a list of blocks.
 * Blocks are plain JSON validated by Zod, so content never contains raw HTML.
 */
import { z } from 'zod';
import { SKILL_LEVELS, type SkillLevel } from './constants.js';

export const SECTION_KINDS = [
  { value: 'what_is', label: 'What is it?' },
  { value: 'why_exists', label: 'Why does it exist?' },
  { value: 'why_learn', label: 'Why learn it?' },
  { value: 'real_world_usage', label: 'Where it is used' },
  { value: 'simple_explanation', label: 'Simple explanation' },
  { value: 'analogy', label: 'Analogy' },
  { value: 'internals', label: 'How it works inside' },
  { value: 'diagram', label: 'Diagram' },
  { value: 'syntax_examples', label: 'Syntax and examples' },
  { value: 'line_by_line', label: 'Line-by-line walkthrough' },
  { value: 'practical_implementation', label: 'Practical implementation' },
  { value: 'common_mistakes', label: 'Common mistakes' },
  { value: 'debugging', label: 'Debugging' },
  { value: 'exercises_beginner', label: 'Beginner exercises' },
  { value: 'exercises_intermediate', label: 'Intermediate exercises' },
  { value: 'exercises_advanced', label: 'Advanced exercises' },
  { value: 'scenarios', label: 'Real-world scenarios' },
  { value: 'interview_questions', label: 'Interview questions' },
  { value: 'coding_challenges', label: 'Coding challenges' },
  { value: 'topic_assessment', label: 'Check your understanding' },
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number]['value'];
export const SECTION_KIND_VALUES = SECTION_KINDS.map((s) => s.value) as [SectionKind, ...SectionKind[]];
export const sectionKindIndex = (k: SectionKind) => SECTION_KIND_VALUES.indexOf(k);

export const CONTENT_STATUSES = [
  'draft',
  'ai_generated',
  'in_review',
  'verified',
  'published',
  'deprecated',
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Draft',
  ai_generated: 'AI draft — not reviewed',
  in_review: 'In review',
  verified: 'Approved — not published',
  published: 'Published',
  deprecated: 'Superseded',
};

export const TECH_KINDS = ['language', 'framework', 'library', 'tool', 'platform', 'concept_area'] as const;
export type TechKind = (typeof TECH_KINDS)[number];

const slug = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single hyphens');
export const slugSchema = slug;

/** Languages that a plain `code` block may be tagged with besides programming-language slugs. */
export const NON_PROGRAMMING_CODE_LANGS = [
  'text',
  'bash',
  'shell',
  'http',
  'json',
  'yaml',
  'sql',
  'xml',
  'pseudocode',
] as const;

const text = (max = 4000) =>
  z.string().trim().min(1, 'Required').max(max, `Keep this under ${max} characters`);
const codeText = z.string().min(1, 'Required').max(20_000, 'Code is limited to 20,000 characters');

export const blockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: text() }),
  z.object({ type: z.literal('heading'), text: text(200) }),
  z.object({
    type: z.literal('list'),
    ordered: z.boolean().default(false),
    items: z.array(text(1000)).min(1).max(40),
  }),
  z.object({
    type: z.literal('callout'),
    tone: z.enum(['note', 'tip', 'warning', 'danger']),
    title: text(120).optional(),
    text: text(),
  }),
  /** A snippet in one fixed language (HTTP message, shell command, pseudocode…). Does not change with the language switcher. */
  z.object({
    type: z.literal('code'),
    language: z.string().min(1).max(30),
    code: codeText,
    caption: text(200).optional(),
  }),
  /** The same idea in several programming languages; the learner's selected language is shown. */
  z.object({
    type: z.literal('code_variants'),
    caption: text(200).optional(),
    variants: z
      .record(slug, codeText)
      .refine((v) => Object.keys(v).length >= 1, 'Add at least one language variant'),
  }),
  /** Embeds the concept's implementation with this role in the learner's selected language. */
  z.object({
    type: z.literal('code_ref'),
    role: slug.default('reference'),
    caption: text(200).optional(),
  }),
  z
    .object({
      type: z.literal('table'),
      caption: text(200).optional(),
      headers: z.array(z.string().trim().max(200)).min(1).max(8),
      rows: z
        .array(z.array(z.string().max(1000)))
        .min(1)
        .max(60),
    })
    .refine((t) => t.rows.every((r) => r.length === t.headers.length), {
      message: 'Every row must have one cell per header',
      path: ['rows'],
    }),
  z.object({
    type: z.literal('steps'),
    items: z
      .array(z.object({ title: text(200), text: text(2000) }))
      .min(1)
      .max(20),
  }),
  /** Exercise with an optional hint and a solution the learner reveals on demand. */
  z.object({
    type: z.literal('exercise'),
    prompt: text(),
    hint: text(2000).optional(),
    solution: text(8000).optional(),
  }),
  /** Question/answer pairs (interview questions, self-checks). Answers are revealed on demand. */
  z.object({
    type: z.literal('qa'),
    items: z
      .array(z.object({ q: text(1000), a: text(6000) }))
      .min(1)
      .max(30),
  }),
]);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block['type'];
export const BLOCK_TYPES: { value: BlockType; label: string }[] = [
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'heading', label: 'Heading' },
  { value: 'list', label: 'List' },
  { value: 'callout', label: 'Callout' },
  { value: 'code', label: 'Code (fixed language)' },
  { value: 'code_variants', label: 'Code in several languages' },
  { value: 'code_ref', label: 'Implementation embed' },
  { value: 'table', label: 'Table' },
  { value: 'steps', label: 'Steps' },
  { value: 'exercise', label: 'Exercise' },
  { value: 'qa', label: 'Questions & answers' },
];

export const sectionBodySchema = z.object({ blocks: z.array(blockSchema).min(1).max(60) });
export type SectionBody = z.infer<typeof sectionBodySchema>;

export const lineNoteSchema = z
  .object({ from: z.number().int().min(1), to: z.number().int().min(1), note: text(1000) })
  .refine((n) => n.to >= n.from, { message: '"to" must be ≥ "from"', path: ['to'] });

export const implementationBodySchema = z
  .object({
    code: codeText,
    lineNotes: z.array(lineNoteSchema).max(80).default([]),
    timeComplexity: z.string().trim().max(60).optional(),
    spaceComplexity: z.string().trim().max(60).optional(),
    sampleStdin: z.string().max(10_000).optional(),
    expectedStdout: z.string().max(10_000).optional(),
    languageNotes: z.string().trim().max(4000).optional(),
  })
  .superRefine((b, ctx) => {
    const lines = b.code.split('\n').length;
    b.lineNotes.forEach((n, i) => {
      if (n.to > lines)
        ctx.addIssue({
          code: 'custom',
          path: ['lineNotes', i, 'to'],
          message: `Code has only ${lines} lines`,
        });
    });
  });
export type ImplementationBody = z.infer<typeof implementationBodySchema>;

/** Block types that change when the learner switches programming language. */
export const isLanguageDependentBlock = (b: Block) => b.type === 'code_variants' || b.type === 'code_ref';

// ---------- Admin input schemas ----------
export const categoryInputSchema = z.object({
  slug,
  name: text(80),
  description: z.string().trim().max(500).optional(),
  sort: z.number().int().min(0).max(1000).default(0),
});

export const technologyInputSchema = z.object({
  slug,
  categorySlug: slug,
  name: text(80),
  kind: z.enum(TECH_KINDS),
  summary: z.string().trim().max(600).optional(),
  homepageUrl: z.url({ protocol: /^https$/ }).optional(),
  docsUrl: z.url({ protocol: /^https$/ }).optional(),
  currentVersion: z.string().trim().max(40).optional(),
  sort: z.number().int().min(0).max(1000).default(0),
});
export const technologyUpdateSchema = technologyInputSchema
  .partial()
  .extend({ status: z.enum(['draft', 'published']).optional() })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const referenceInputSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  title: text(200),
  publisher: z.string().trim().max(120).optional(),
  isOfficial: z.boolean().default(false),
});

export const conceptInputSchema = z.object({
  slug,
  title: text(120),
  summary: z.string().trim().max(600).optional(),
  baseDifficulty: z.enum(SKILL_LEVELS),
  estMinutes: z.number().int().min(1).max(600).optional(),
  /** Technology slugs; the first one is the primary technology. */
  technologies: z.array(slug).min(1).max(8),
  techVersionNote: z.string().trim().max(200).optional(),
});
export const conceptUpdateSchema = conceptInputSchema
  .partial()
  .extend({
    prerequisites: z
      .array(z.object({ slug, strength: z.enum(['required', 'recommended']).default('required') }))
      .max(20)
      .optional(),
    objectives: z
      .array(z.object({ level: z.enum(SKILL_LEVELS), text: text(300) }))
      .max(40)
      .optional(),
    references: z.array(referenceInputSchema).max(30).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const sectionSaveSchema = z
  .object({ body: sectionBodySchema.optional(), notApplicableReason: text(300).optional() })
  .refine((v) => (v.body ? 1 : 0) + (v.notApplicableReason ? 1 : 0) === 1, {
    message: 'Provide either section content or a reason it does not apply, not both',
  });
export const implementationSaveSchema = z.object({ body: implementationBodySchema });
export const reviewActionSchema = z.object({ notes: z.string().trim().max(2000).optional() });

export const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(100) });

// ---------- DTOs ----------
export interface CategoryDto {
  slug: string;
  name: string;
  description: string | null;
  technologies: TechnologySummaryDto[];
}
export interface TechnologySummaryDto {
  slug: string;
  name: string;
  kind: TechKind;
  summary: string | null;
  conceptCount: number;
}
export interface TechnologyDto extends TechnologySummaryDto {
  category: { slug: string; name: string };
  homepageUrl: string | null;
  docsUrl: string | null;
  currentVersion: string | null;
  concepts: ConceptSummaryDto[];
}
export interface ConceptSummaryDto {
  slug: string;
  title: string;
  summary: string | null;
  baseDifficulty: SkillLevel;
  estMinutes: number | null;
}
export interface ProgrammingLanguageDto {
  slug: string;
  name: string;
  fileExt: string;
}
export interface RevisionMetaDto {
  revisionId: string;
  version: number;
  status: ContentStatus;
  authorKind: 'human' | 'ai';
  aiModel: string | null;
  reviewedAt: string | null;
}
export interface LessonSectionDto extends RevisionMetaDto {
  kind: SectionKind;
  body: SectionBody;
}
export interface LessonImplementationDto extends RevisionMetaDto {
  language: string;
  role: string;
  body: ImplementationBody;
}
export interface LessonDto {
  slug: string;
  title: string;
  summary: string | null;
  baseDifficulty: SkillLevel;
  estMinutes: number | null;
  techVersionNote: string | null;
  status: ContentStatus;
  lastReviewedAt: string | null;
  technologies: { slug: string; name: string; isPrimary: boolean }[];
  prerequisites: { slug: string; title: string; strength: 'required' | 'recommended' }[];
  objectives: { level: SkillLevel; text: string }[];
  references: {
    url: string;
    title: string;
    publisher: string | null;
    isOfficial: boolean;
    lastStatus: number | null;
  }[];
  languages: ProgrammingLanguageDto[];
  levels: { level: SkillLevel; sections: LessonSectionDto[] }[];
  implementations: LessonImplementationDto[];
  /** True when the response includes unpublished drafts (author/reviewer preview). */
  preview: boolean;
}
export interface SearchResultDto {
  concepts: (ConceptSummaryDto & { technology: string | null })[];
  technologies: { slug: string; name: string; kind: TechKind; summary: string | null }[];
}

/** Admin editor view of one section or implementation slot. */
export interface EditorSlotDto {
  entityId: string | null;
  notApplicableReason?: string | null;
  published: RevisionMetaDto | null;
  open: (RevisionMetaDto & { reviewNotes: string | null }) | null;
}
export interface ConceptEditorDto {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  baseDifficulty: SkillLevel;
  estMinutes: number | null;
  techVersionNote: string | null;
  status: ContentStatus;
  technologies: string[];
  prerequisites: { slug: string; strength: 'required' | 'recommended' }[];
  objectives: { level: SkillLevel; text: string }[];
  references: {
    url: string;
    title: string;
    publisher: string | null;
    isOfficial: boolean;
    lastStatus: number | null;
    lastCheckedAt: string | null;
  }[];
  sections: (EditorSlotDto & { level: SkillLevel; kind: SectionKind })[];
  implementations: (EditorSlotDto & { language: string; role: string })[];
}
export interface ConceptListItemDto {
  id: string;
  slug: string;
  title: string;
  status: ContentStatus;
  technologies: string[];
  sectionCounts: { published: number; pending: number; draft: number };
  updatedAt: string;
}
export interface RevisionDto extends RevisionMetaDto {
  entityType: 'section' | 'implementation';
  entityId: string;
  concept: { id: string; slug: string; title: string };
  /** For sections: level + kind. For implementations: language + role. */
  slot: { level?: SkillLevel; kind?: SectionKind; language?: string; role?: string };
  body: SectionBody | ImplementationBody;
  publishedBody: SectionBody | ImplementationBody | null;
  authorId: string | null;
  authorName: string | null;
  reviewedByName: string | null;
  reviewNotes: string | null;
  createdAt: string;
}
export interface ReviewQueueItemDto {
  revisionId: string;
  status: ContentStatus;
  entityType: 'section' | 'implementation';
  concept: { slug: string; title: string };
  slotLabel: string;
  authorKind: 'human' | 'ai';
  authorName: string | null;
  createdAt: string;
}
export interface TechnologyAdminDto {
  id: string;
  slug: string;
  name: string;
  kind: TechKind;
  status: 'draft' | 'published';
  category: { slug: string; name: string };
  summary: string | null;
  homepageUrl: string | null;
  docsUrl: string | null;
  currentVersion: string | null;
  sort: number;
  conceptCount: number;
}

export const levelLabel = (l: SkillLevel) => l.charAt(0).toUpperCase() + l.slice(1);
export const sectionLabel = (k: SectionKind) => SECTION_KINDS.find((s) => s.value === k)?.label ?? k;
