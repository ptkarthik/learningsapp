import 'reflect-metadata';
import { ConsoleLogger, Logger, type LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toNodeHandler } from 'better-auth/node';
import express from 'express';
import helmet from 'helmet';
import { cleanupOpenApiDoc, ZodValidationPipe } from 'nestjs-zod';
import { createDb, runMigrations } from '@devskill/db';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config.js';
import { createAuth } from './auth/auth.js';
import { applyBootstrapAdmins } from './auth/roles.js';
import { createMailer } from './mail/mailer.js';
import { ProblemFilter } from './common/problem.filter.js';

const LEVELS: Record<AppConfig['LOG_LEVEL'], LogLevel[]> = {
  debug: ['debug', 'log', 'warn', 'error', 'fatal'],
  info: ['log', 'warn', 'error', 'fatal'],
  warn: ['warn', 'error', 'fatal'],
  error: ['error', 'fatal'],
};

export async function createApp(config: AppConfig) {
  const handle = await createDb(config.DATABASE_URL);
  if (config.DB_AUTO_MIGRATE) await runMigrations(handle);
  const mailer = createMailer(config, handle.db);
  const auth = createAuth(config, handle.db, mailer);
  const promoted = await applyBootstrapAdmins(handle.db, config.bootstrapSuperAdmins);

  const logger = new ConsoleLogger({
    json: config.NODE_ENV === 'production',
    logLevels: config.NODE_ENV === 'test' ? ['error', 'fatal'] : LEVELS[config.LOG_LEVEL],
  });
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot({ config, handle, auth, mailer }),
    {
      bodyParser: false,
      logger,
    },
  );
  if (promoted.length) Logger.log(`Bootstrap super_admin: ${promoted.join(', ')}`, 'Bootstrap');

  app.set('trust proxy', 'loopback');
  app.use(helmet());
  const http = app.getHttpAdapter().getInstance() as express.Express;
  // Better Auth needs the raw request body, so it is mounted before the JSON parser.
  http.all('/api/auth/*splat', toNodeHandler(auth));
  app.use(express.json({ limit: '256kb' }));
  if (config.NODE_ENV !== 'test') {
    const reqLogger = new Logger('HTTP');
    app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
      const t0 = performance.now();
      res.on('finish', () =>
        reqLogger.log(
          `${req.method} ${req.originalUrl} ${res.statusCode} ${Math.round(performance.now() - t0)}ms`,
        ),
      );
      next();
    });
  }

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalFilters(new ProblemFilter());
  app.enableShutdownHooks();

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('DevSkill AI API')
      .setVersion('0.1.0')
      .setDescription(
        'Authentication endpoints live under /api/auth (Better Auth). Errors use RFC 9457 problem+json.',
      )
      .addCookieAuth('better-auth.session_token')
      .build(),
  );
  SwaggerModule.setup('api/docs', app, cleanupOpenApiDoc(doc), { jsonDocumentUrl: 'api/docs/openapi.json' });

  const close = async () => {
    await app.close();
    await handle.close();
  };
  return { app, handle, auth, mailer, close };
}
