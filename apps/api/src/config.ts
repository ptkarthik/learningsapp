import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    /** postgres://… in staging/production; pglite:<dir> or pglite:memory for local dev/tests. */
    DATABASE_URL: z.string().default('pglite:./.data/pglite'),
    DB_AUTO_MIGRATE: bool.default(true),
    /** Public origin of the web app. Auth routes are proxied through it so cookies are first-party. */
    APP_URL: z.url().default('http://localhost:3000'),
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
    EMAIL_TRANSPORT: z.enum(['dev-outbox', 'smtp']).default('dev-outbox'),
    EMAIL_FROM: z.string().default('DevSkill AI <no-reply@devskill.local>'),
    SMTP_URL: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    /** Comma-separated emails that receive super_admin on sign-up or at startup. */
    BOOTSTRAP_SUPER_ADMIN_EMAILS: z.string().default(''),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().default(120),
    /** Better Auth brute-force protection on auth endpoints. Only disable for automated end-to-end runs. */
    AUTH_RATE_LIMIT: bool.default(true),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.EMAIL_TRANSPORT !== 'smtp')
        ctx.addIssue({ code: 'custom', path: ['EMAIL_TRANSPORT'], message: 'production requires smtp' });
      if (env.DATABASE_URL.startsWith('pglite:'))
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message: 'production requires a PostgreSQL server',
        });
      if (!env.AUTH_RATE_LIMIT)
        ctx.addIssue({
          code: 'custom',
          path: ['AUTH_RATE_LIMIT'],
          message: 'auth rate limiting cannot be disabled in production',
        });
    }
    if (env.EMAIL_TRANSPORT === 'smtp' && !env.SMTP_URL)
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_URL'],
        message: 'SMTP_URL is required when EMAIL_TRANSPORT=smtp',
      });
    if (Boolean(env.GITHUB_CLIENT_ID) !== Boolean(env.GITHUB_CLIENT_SECRET))
      ctx.addIssue({
        code: 'custom',
        path: ['GITHUB_CLIENT_SECRET'],
        message: 'set both GitHub client id and secret',
      });
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET))
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_SECRET'],
        message: 'set both Google client id and secret',
      });
  });

export type AppConfig = z.infer<typeof envSchema> & { bootstrapSuperAdmins: string[] };

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${msg}`);
  }
  return {
    ...parsed.data,
    bootstrapSuperAdmins: parsed.data.BOOTSTRAP_SUPER_ADMIN_EMAILS.split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  };
}

export const CONFIG = Symbol('CONFIG');
