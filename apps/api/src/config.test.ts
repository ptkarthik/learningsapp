import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

const base = { AUTH_SECRET: 'x'.repeat(32) };

describe('loadConfig', () => {
  it('applies development defaults', () => {
    const c = loadConfig(base);
    expect(c).toMatchObject({ PORT: 4000, EMAIL_TRANSPORT: 'dev-outbox', DB_AUTO_MIGRATE: true });
  });
  it('requires a strong AUTH_SECRET', () =>
    expect(() => loadConfig({ AUTH_SECRET: 'short' })).toThrow(/AUTH_SECRET/));
  it('refuses dev-only settings in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(/smtp[\s\S]*PostgreSQL/);
  });
  it('requires both OAuth credentials', () =>
    expect(() => loadConfig({ ...base, GITHUB_CLIENT_ID: 'id' })).toThrow(/GitHub/));
  it('normalises bootstrap admin emails', () =>
    expect(
      loadConfig({ ...base, BOOTSTRAP_SUPER_ADMIN_EMAILS: ' A@x.io, ,b@y.io' }).bootstrapSuperAdmins,
    ).toEqual(['a@x.io', 'b@y.io']));
});

describe('auth rate limit flag', () => {
  it('cannot be disabled in production', () =>
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: 'production',
        EMAIL_TRANSPORT: 'smtp',
        SMTP_URL: 'smtp://x',
        DATABASE_URL: 'postgres://x/y',
        AUTH_RATE_LIMIT: 'false',
      }),
    ).toThrow(/AUTH_RATE_LIMIT/));
});
