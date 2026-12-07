import { DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { DbHandle } from '@devskill/db';
import { CONFIG, type AppConfig } from './config.js';
import { DB, DB_HANDLE } from './database/tokens.js';
import { AUTH, type Auth } from './auth/auth.js';
import { MAILER, type Mailer } from './mail/mailer.js';
import { RolesGuard, SessionGuard } from './auth/guards.js';
import { AuditService } from './common/audit.service.js';
import { MeController } from './me/me.controller.js';
import { MeService } from './me/me.service.js';
import { AdminController } from './admin/admin.controller.js';
import { AdminService } from './admin/admin.service.js';
import { DevController } from './dev/dev.controller.js';
import { HealthController } from './health/health.controller.js';
import { MetaController } from './health/meta.controller.js';
import { CatalogueController } from './catalogue/catalogue.controller.js';
import { CatalogueService } from './catalogue/catalogue.service.js';
import { ContentController } from './content/content.controller.js';
import { ContentService } from './content/content.service.js';

export interface AppDeps {
  config: AppConfig;
  handle: DbHandle;
  auth: Auth;
  mailer: Mailer;
}

@Module({})
export class AppModule {
  static forRoot(deps: AppDeps): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ name: 'default', ttl: 60_000, limit: deps.config.RATE_LIMIT_PER_MINUTE }],
          skipIf: () => deps.config.NODE_ENV === 'test',
        }),
      ],
      controllers: [
        MeController,
        AdminController,
        DevController,
        HealthController,
        MetaController,
        CatalogueController,
        ContentController,
      ],
      providers: [
        { provide: CONFIG, useValue: deps.config },
        { provide: DB_HANDLE, useValue: deps.handle },
        { provide: DB, useValue: deps.handle.db },
        { provide: AUTH, useValue: deps.auth },
        { provide: MAILER, useValue: deps.mailer },
        { provide: APP_GUARD, useClass: SessionGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        AuditService,
        MeService,
        AdminService,
        CatalogueService,
        ContentService,
      ],
    };
  }
}
