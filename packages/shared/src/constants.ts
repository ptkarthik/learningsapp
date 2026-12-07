/**
 * Option lists used by onboarding and profile settings in Phase 1.
 * Phase 2 moves technologies into the database-driven catalogue and Phase 7 maps
 * career goals onto roadmap records; the slugs here are kept stable for that migration.
 */
export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const EXPLAIN_DEPTHS = [
  { value: 'beginner_eli5', label: 'Explain like I am a complete beginner' },
  { value: 'simple', label: 'Simple explanation' },
  { value: 'technical', label: 'Technical explanation' },
  { value: 'advanced', label: 'Advanced engineering explanation' },
  { value: 'interview', label: 'Interview-focused explanation' },
  { value: 'real_world', label: 'Real-world implementation explanation' },
] as const;
export type ExplainDepth = (typeof EXPLAIN_DEPTHS)[number]['value'];
export const EXPLAIN_DEPTH_VALUES = EXPLAIN_DEPTHS.map((d) => d.value) as [ExplainDepth, ...ExplainDepth[]];

export const CAREER_GOALS = [
  { value: 'java-developer', label: 'Java Developer' },
  { value: 'python-developer', label: 'Python Developer' },
  { value: 'javascript-developer', label: 'JavaScript Developer' },
  { value: 'typescript-developer', label: 'TypeScript Developer' },
  { value: 'frontend-developer', label: 'Frontend Developer' },
  { value: 'backend-developer', label: 'Backend Developer' },
  { value: 'full-stack-developer', label: 'Full Stack Developer' },
  { value: 'automation-tester', label: 'Automation Tester' },
  { value: 'sdet', label: 'SDET' },
  { value: 'senior-sdet', label: 'Senior SDET' },
  { value: 'qa-architect', label: 'QA Architect' },
  { value: 'devops-engineer', label: 'DevOps Engineer' },
  { value: 'cloud-engineer', label: 'Cloud Engineer' },
  { value: 'data-engineer', label: 'Data Engineer' },
  { value: 'ai-engineer', label: 'AI Engineer' },
  { value: 'ml-engineer', label: 'Machine Learning Engineer' },
  { value: 'cybersecurity-engineer', label: 'Cybersecurity Engineer' },
  { value: 'software-architect', label: 'Software Architect' },
] as const;
export type CareerGoal = (typeof CAREER_GOALS)[number]['value'];
export const CAREER_GOAL_VALUES = CAREER_GOALS.map((c) => c.value) as [CareerGoal, ...CareerGoal[]];

export const PROGRAMMING_LANGUAGES = [
  { value: 'java', label: 'Java' },
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'swift', label: 'Swift' },
  { value: 'php', label: 'PHP' },
  { value: 'ruby', label: 'Ruby' },
] as const;
export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number]['value'];
export const PROGRAMMING_LANGUAGE_VALUES = PROGRAMMING_LANGUAGES.map((l) => l.value) as [
  ProgrammingLanguage,
  ...ProgrammingLanguage[],
];

/** Technologies a learner can self-rate during onboarding (seed for skill-gap analysis). */
export const SELF_RATED_TECHNOLOGIES = [
  { value: 'java', label: 'Java', group: 'Languages' },
  { value: 'python', label: 'Python', group: 'Languages' },
  { value: 'javascript', label: 'JavaScript', group: 'Languages' },
  { value: 'typescript', label: 'TypeScript', group: 'Languages' },
  { value: 'sql', label: 'SQL', group: 'Data' },
  { value: 'dsa', label: 'Data structures & algorithms', group: 'Fundamentals' },
  { value: 'git', label: 'Git', group: 'Tools' },
  { value: 'html-css', label: 'HTML & CSS', group: 'Web' },
  { value: 'http-rest', label: 'HTTP & REST APIs', group: 'Web' },
  { value: 'manual-testing', label: 'Manual testing', group: 'Testing' },
  { value: 'selenium', label: 'Selenium WebDriver', group: 'Testing' },
  { value: 'playwright', label: 'Playwright', group: 'Testing' },
  { value: 'cypress', label: 'Cypress', group: 'Testing' },
  { value: 'api-testing', label: 'API testing', group: 'Testing' },
  { value: 'ci-cd', label: 'CI/CD', group: 'DevOps' },
  { value: 'docker', label: 'Docker', group: 'DevOps' },
  { value: 'cloud', label: 'Cloud (AWS/Azure/GCP)', group: 'DevOps' },
  { value: 'llm-basics', label: 'LLMs & prompt engineering', group: 'AI' },
] as const;
export type SelfRatedTechnology = (typeof SELF_RATED_TECHNOLOGIES)[number]['value'];
export const SELF_RATED_TECHNOLOGY_VALUES = SELF_RATED_TECHNOLOGIES.map((t) => t.value) as [
  SelfRatedTechnology,
  ...SelfRatedTechnology[],
];

export const ROLES = ['learner', 'reviewer', 'admin', 'super_admin'] as const;
export type Role = (typeof ROLES)[number];
/** Roles that may open the admin area. */
export const ADMIN_ROLES: readonly Role[] = ['admin', 'super_admin'];

export const labelOf = <T extends { value: string; label: string }>(
  list: readonly T[],
  value: string | null | undefined,
) => list.find((i) => i.value === value)?.label ?? value ?? '';
