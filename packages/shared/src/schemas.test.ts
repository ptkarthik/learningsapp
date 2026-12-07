import { describe, expect, it } from 'vitest';
import { heartbeatSchema, onboardingSchema, profileUpdateSchema } from './schemas.js';

const valid = {
  careerGoal: 'sdet',
  experience: 'intermediate',
  preferredLanguage: 'typescript',
  explainDepth: 'simple',
  weeklyGoalMinutes: 300,
  knownSkills: [{ technology: 'selenium', level: 'intermediate' }],
  timezone: 'Asia/Kolkata',
};

describe('onboardingSchema', () => {
  it('accepts a valid payload', () => expect(onboardingSchema.safeParse(valid).success).toBe(true));
  it('rejects unknown career goals', () =>
    expect(onboardingSchema.safeParse({ ...valid, careerGoal: 'astronaut' }).success).toBe(false));
  it('rejects duplicate technology ratings', () => {
    const r = onboardingSchema.safeParse({
      ...valid,
      knownSkills: [
        { technology: 'java', level: 'beginner' },
        { technology: 'java', level: 'expert' },
      ],
    });
    expect(r.success).toBe(false);
  });
  it('rejects unrealistic weekly goals', () =>
    expect(onboardingSchema.safeParse({ ...valid, weeklyGoalMinutes: 5 }).success).toBe(false));
});

describe('profileUpdateSchema', () => {
  it('rejects an empty update', () => expect(profileUpdateSchema.safeParse({}).success).toBe(false));
  it('accepts a single field', () =>
    expect(profileUpdateSchema.safeParse({ explainDepth: 'interview' }).success).toBe(true));
});

describe('heartbeatSchema', () => {
  it('caps a single heartbeat at 120 seconds', () =>
    expect(heartbeatSchema.safeParse({ activeSeconds: 600 }).success).toBe(false));
});
