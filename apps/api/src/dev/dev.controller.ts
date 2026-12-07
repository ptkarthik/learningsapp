import { Controller, Get, Inject, NotFoundException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { desc, devOutbox, type Db } from '@devskill/db';
import { Public } from '../common/decorators.js';
import { DB } from '../database/tokens.js';
import { CONFIG, type AppConfig } from '../config.js';

/**
 * Development mailbox: lists emails captured by the dev-outbox transport.
 * Disabled (404) unless EMAIL_TRANSPORT=dev-outbox and NODE_ENV is not production.
 */
@ApiExcludeController()
@Controller('dev')
export class DevController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Get('mailbox')
  async mailbox() {
    if (this.config.EMAIL_TRANSPORT !== 'dev-outbox' || this.config.NODE_ENV === 'production')
      throw new NotFoundException();
    const rows = await this.db.select().from(devOutbox).orderBy(desc(devOutbox.id)).limit(50);
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  }
}
