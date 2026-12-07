import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MeService } from '../src/me/me.service.js';
import { ORIGIN, latestLink, signUpVerified, startTestApp } from './helpers.js';

let t: Awaited<ReturnType<typeof startTestApp>>;

beforeAll(async () => {
  t = await startTestApp({ BOOTSTRAP_SUPER_ADMIN_EMAILS: 'boss@example.test' });
});
afterAll(async () => {
  await t.close();
});

const onboarding = {
  careerGoal: 'sdet',
  experience: 'intermediate',
  preferredLanguage: 'typescript',
  explainDepth: 'simple',
  weeklyGoalMinutes: 300,
  knownSkills: [
    { technology: 'selenium', level: 'intermediate' },
    { technology: 'java', level: 'beginner' },
  ],
  timezone: 'Asia/Kolkata',
};

describe('health', () => {
  it('is public', async () => {
    await t.agent().get('/api/v1/health').expect(200, { status: 'ok' });
    await t.agent().get('/api/v1/health/ready').expect(200);
  });
  it('serves the OpenAPI document', async () => {
    const res = await t.agent().get('/api/docs/openapi.json').expect(200);
    expect(Object.keys(res.body.paths)).toContain('/api/v1/me/onboarding');
  });
});

describe('authentication', () => {
  it('rejects anonymous access with problem+json', async () => {
    const res = await t.agent().get('/api/v1/me').expect(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({ status: 401, code: 'unauthenticated', instance: '/api/v1/me' });
  });

  it('blocks sign-in until the email is verified, then signs in via the verification link', async () => {
    const agent = t.agent();
    await agent
      .post('/api/auth/sign-up/email')
      .set('Origin', ORIGIN)
      .send({ name: 'Asha Learner', email: 'asha@example.test', password: 'correct horse battery' })
      .expect(200);
    const signIn = await t
      .agent()
      .post('/api/auth/sign-in/email')
      .set('Origin', ORIGIN)
      .send({ email: 'asha@example.test', password: 'correct horse battery' });
    expect(signIn.status).toBe(403);

    const link = await latestLink(t.agent(), 'asha@example.test');
    expect(link).toContain('/api/auth/verify-email');
    await agent.get(link);
    const me = await agent.get('/api/v1/me').expect(200);
    expect(me.body).toMatchObject({ email: 'asha@example.test', emailVerified: true, roles: ['learner'] });
    expect(me.body.profile.onboardingCompletedAt).toBeNull();
    expect(JSON.stringify(me.body)).not.toMatch(/password/i);
  });

  it('rejects short passwords', async () => {
    const res = await t
      .agent()
      .post('/api/auth/sign-up/email')
      .set('Origin', ORIGIN)
      .send({ name: 'X', email: 'short@example.test', password: 'abc' });
    expect(res.status).toBe(400);
  });

  it('supports password reset by email', async () => {
    await signUpVerified(t.server, t.agent, 'Reset Me', 'reset@example.test', 'original password 1');
    await t
      .agent()
      .post('/api/auth/request-password-reset')
      .set('Origin', ORIGIN)
      .send({ email: 'reset@example.test', redirectTo: '/reset-password' })
      .expect(200);
    const link = await latestLink(t.agent(), 'reset@example.test');
    const redirect = await t.agent().get(link);
    const location = new URL(redirect.headers.location!, ORIGIN);
    const token = location.searchParams.get('token');
    expect(token).toBeTruthy();
    await t
      .agent()
      .post('/api/auth/reset-password')
      .set('Origin', ORIGIN)
      .send({ newPassword: 'brand new password 2', token })
      .expect(200);
    await t
      .agent()
      .post('/api/auth/sign-in/email')
      .set('Origin', ORIGIN)
      .send({ email: 'reset@example.test', password: 'brand new password 2' })
      .expect(200);
  });
});

describe('onboarding, profile and dashboard', () => {
  it('validates onboarding input and stores the profile', async () => {
    const agent = await signUpVerified(t.server, t.agent, 'Ravi Tester', 'ravi@example.test');
    const bad = await agent
      .post('/api/v1/me/onboarding')
      .set('Origin', ORIGIN)
      .send({ ...onboarding, careerGoal: 'pilot' });
    expect(bad.status).toBe(422);
    expect(bad.body.code).toBe('validation_failed');
    expect(bad.body.errors[0].path).toBe('careerGoal');

    const badTz = await agent
      .post('/api/v1/me/onboarding')
      .set('Origin', ORIGIN)
      .send({ ...onboarding, timezone: 'Mars/Base' });
    expect(badTz.status).toBe(422);
    expect(badTz.body.code).toBe('invalid_timezone');

    const ok = await agent.post('/api/v1/me/onboarding').set('Origin', ORIGIN).send(onboarding).expect(200);
    expect(ok.body.profile).toMatchObject({
      careerGoal: 'sdet',
      preferredLanguage: 'typescript',
      timezone: 'Asia/Kolkata',
    });
    expect(ok.body.profile.onboardingCompletedAt).not.toBeNull();

    const upd = await agent
      .patch('/api/v1/me/profile')
      .set('Origin', ORIGIN)
      .send({ name: 'Ravi K', explainDepth: 'interview' })
      .expect(200);
    expect(upd.body).toMatchObject({ name: 'Ravi K', profile: { explainDepth: 'interview' } });

    const hb = await agent
      .post('/api/v1/me/activity/heartbeat')
      .set('Origin', ORIGIN)
      .send({ activeSeconds: 60 })
      .expect(200);
    expect(hb.body.activeSeconds).toBe(60);

    const dash = await agent.get('/api/v1/me/dashboard').expect(200);
    expect(dash.body).toMatchObject({
      greetingName: 'Ravi',
      onboardingComplete: true,
      careerGoal: 'sdet',
      learning: { weeklyGoalMinutes: 300, totalMinutes: 1 },
      streak: { current: 0 }, // below the 5-minute daily threshold
    });
    expect(dash.body.learning.last14Days).toHaveLength(14);
  });

  it('caps heartbeat credit by wall-clock time and builds streaks', async () => {
    const agent = await signUpVerified(t.server, t.agent, 'Mina Streak', 'mina@example.test');
    const me = (await agent.get('/api/v1/me').expect(200)).body;
    const svc = t.app.get(MeService);
    const user = { ...me, roles: ['learner'] };
    const d1 = new Date('2026-12-01T10:00:00Z');
    expect((await svc.heartbeat(user, 120, d1)).activeSeconds).toBe(60); // first beat capped at 60
    expect((await svc.heartbeat(user, 120, new Date(d1.getTime() + 10_000))).activeSeconds).toBe(70); // only 10s elapsed
    let t0 = d1.getTime() + 10_000;
    for (let i = 0; i < 5; i++) {
      t0 += 120_000;
      await svc.heartbeat(user, 120, new Date(t0));
    }
    // two more qualifying days
    for (const day of ['2026-12-02', '2026-12-03']) {
      let ts = new Date(`${day}T10:00:00Z`).getTime();
      await svc.heartbeat(user, 60, new Date(ts));
      for (let i = 0; i < 3; i++) {
        ts += 120_000;
        await svc.heartbeat(user, 120, new Date(ts));
      }
    }
    const dash = await svc.dashboard(user, new Date('2026-12-03T18:00:00Z'));
    expect(dash.streak).toEqual({ current: 3, longest: 3, activeToday: true });
    expect(dash.learning.totalMinutes).toBe(Math.floor((670 + 420 + 420) / 60));
  });
});

describe('admin and RBAC', () => {
  it('denies learners and allows bootstrap super admins', async () => {
    const learner = await signUpVerified(t.server, t.agent, 'Plain Learner', 'plain@example.test');
    const denied = await learner.get('/api/v1/admin/users').expect(403);
    expect(denied.body.code).toBe('forbidden');

    const boss = await signUpVerified(t.server, t.agent, 'The Boss', 'boss@example.test');
    const me = await boss.get('/api/v1/me').expect(200);
    expect(me.body.roles).toEqual(expect.arrayContaining(['learner', 'super_admin']));

    const list = await boss.get('/api/v1/admin/users').query({ q: 'plain' }).expect(200);
    expect(list.body.items).toHaveLength(1);
    const target = list.body.items[0];

    await boss
      .post(`/api/v1/admin/users/${target.id}/roles`)
      .set('Origin', ORIGIN)
      .send({ role: 'reviewer' })
      .expect(201);
    const after = await learner.get('/api/v1/me').expect(200);
    expect(after.body.roles).toContain('reviewer');

    await boss.delete(`/api/v1/admin/users/${target.id}/roles/learner`).set('Origin', ORIGIN).expect(409);
    await boss
      .delete(`/api/v1/admin/users/${me.body.id}/roles/super_admin`)
      .set('Origin', ORIGIN)
      .expect(409);
    await boss.delete(`/api/v1/admin/users/${target.id}/roles/reviewer`).set('Origin', ORIGIN).expect(200);
    await boss
      .post('/api/v1/admin/users/nope/roles')
      .set('Origin', ORIGIN)
      .send({ role: 'reviewer' })
      .expect(404);

    const audit = await boss.get('/api/v1/admin/audit-log').expect(200);
    const actions = audit.body.items.map((i: { action: string }) => i.action);
    expect(actions).toEqual(expect.arrayContaining(['role.granted', 'role.revoked', 'user.signup']));

    const health = await boss.get('/api/v1/admin/health').expect(200);
    expect(health.body.database).toMatchObject({ ok: true, kind: 'pglite' });
  });

  it('paginates users with a cursor', async () => {
    const boss = await (async () => {
      const a = t.agent();
      await a
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .send({ email: 'boss@example.test', password: 'correct horse battery' })
        .expect(200);
      return a;
    })();
    const all: string[] = [];
    let cursor: string | null = null;
    do {
      const res: { body: { items: { email: string }[]; nextCursor: string | null } } = await boss
        .get('/api/v1/admin/users')
        .query(cursor ? { cursor } : {})
        .expect(200);
      all.push(...res.body.items.map((u: { email: string }) => u.email));
      cursor = res.body.nextCursor;
    } while (cursor);
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBeGreaterThanOrEqual(6);
    await boss.get('/api/v1/admin/users').query({ cursor: 'garbage' }).expect(400);
  });
});

describe('dev mailbox', () => {
  it('is disabled when the SMTP transport is configured', async () => {
    const t2 = await startTestApp({ EMAIL_TRANSPORT: 'smtp', SMTP_URL: 'smtp://localhost:2525' });
    try {
      await t2.agent().get('/api/v1/dev/mailbox').expect(404);
    } finally {
      await t2.close();
    }
  });
});

describe('meta', () => {
  it('advertises only configured sign-in providers', async () => {
    const res = await t.agent().get('/api/v1/meta').expect(200);
    expect(res.body).toEqual({ socialProviders: [], devMailbox: true, passwordMinLength: 10 });
  });
});

describe('auth rate limiting', () => {
  it('throttles repeated sign-in attempts when enabled (non-test environment)', async () => {
    const t3 = await startTestApp({
      NODE_ENV: 'development',
      AUTH_RATE_LIMIT: 'true',
      DB_AUTO_MIGRATE: 'true',
    });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const r = await t3
          .agent()
          .post('/api/auth/sign-in/email')
          .set('Origin', ORIGIN)
          .send({ email: 'nobody@example.test', password: 'wrong password 123' });
        statuses.push(r.status);
      }
      expect(statuses).toContain(429);
    } finally {
      await t3.close();
    }
  });
});
