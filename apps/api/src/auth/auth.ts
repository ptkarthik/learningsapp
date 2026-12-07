import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { randomUUID } from 'node:crypto';
import { accounts, sessions, users, verifications, type Db } from '@devskill/db';
import type { AppConfig } from '../config.js';
import { actionEmail, type Mailer } from '../mail/mailer.js';
import { applyBootstrapAdmins, provisionUser } from './roles.js';
import { auditLog } from '@devskill/db';

export function createAuth(config: AppConfig, db: Db, mailer: Mailer) {
  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (config.GITHUB_CLIENT_ID && config.GITHUB_CLIENT_SECRET)
    socialProviders.github = { clientId: config.GITHUB_CLIENT_ID, clientSecret: config.GITHUB_CLIENT_SECRET };
  if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET)
    socialProviders.google = { clientId: config.GOOGLE_CLIENT_ID, clientSecret: config.GOOGLE_CLIENT_SECRET };

  return betterAuth({
    appName: 'DevSkill AI',
    baseURL: config.APP_URL,
    basePath: '/api/auth',
    secret: config.AUTH_SECRET,
    trustedOrigins: [config.APP_URL],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await mailer.send(
          actionEmail({
            to: user.email,
            subject: 'Reset your DevSkill AI password',
            intro: 'Someone asked to reset the password for your DevSkill AI account.',
            actionLabel: 'Choose a new password',
            url,
          }),
        );
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await mailer.send(
          actionEmail({
            to: user.email,
            subject: 'Verify your email for DevSkill AI',
            intro: `Welcome to DevSkill AI, ${user.name}. Confirm your email address to start learning.`,
            actionLabel: 'Verify email',
            url,
          }),
        );
      },
    },
    socialProviders,
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: config.AUTH_RATE_LIMIT && config.NODE_ENV !== 'test', window: 60, max: 30 },
    advanced: {
      database: { generateId: () => randomUUID() },
      useSecureCookies: config.APP_URL.startsWith('https://'),
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await provisionUser(db, user.id);
            await applyBootstrapAdmins(
              db,
              config.bootstrapSuperAdmins.filter((e) => e === user.email.toLowerCase()),
            );
            await db
              .insert(auditLog)
              .values({ actorId: user.id, action: 'user.signup', entityType: 'user', entityId: user.id });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export const AUTH = Symbol('AUTH');
