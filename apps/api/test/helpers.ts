import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { loadConfig } from '../src/config.js';
import { createApp } from '../src/app.factory.js';

export const ORIGIN = 'http://localhost:3000';

export async function startTestApp(extra: Record<string, string> = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'pglite:memory',
    AUTH_SECRET: 'test-secret-test-secret-test-secret-123',
    APP_URL: ORIGIN,
    EMAIL_TRANSPORT: 'dev-outbox',
    ...extra,
  });
  const ctx = await createApp(config);
  await ctx.app.init();
  const server = ctx.app.getHttpServer();
  return { ...ctx, server, agent: () => request.agent(server) };
}

type Agent = TestAgent;

/** Sign up, open the verification link from the dev mailbox, and return a signed-in agent. */
export async function signUpVerified(
  server: unknown,
  agentFactory: () => Agent,
  name: string,
  email: string,
  password = 'correct horse battery',
) {
  const agent = agentFactory();
  const res = await agent
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name, email, password });
  if (res.status !== 200) throw new Error(`sign-up failed ${res.status} ${res.text}`);
  const link = await latestLink(agentFactory(), email);
  const verify = await agent.get(link).set('Origin', ORIGIN);
  if (verify.status >= 400) throw new Error(`verify failed ${verify.status} ${verify.text}`);
  return agent;
}

export async function latestLink(agent: Agent, email: string): Promise<string> {
  const box = await agent.get('/api/v1/dev/mailbox');
  const mail = (box.body as { to: string; text: string }[]).find((m) => m.to === email);
  if (!mail) throw new Error(`no mail for ${email}`);
  const url = mail.text.match(/https?:\/\/\S+/)?.[0];
  if (!url) throw new Error('no link in mail');
  const u = new URL(url);
  return u.pathname + u.search;
}
