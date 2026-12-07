import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators.js';
import { CONFIG, type AppConfig } from '../config.js';

/** Public, non-sensitive facts the web app needs to render only working controls. */
@ApiTags('meta')
@Controller('meta')
export class MetaController {
  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  @Public()
  @Get()
  meta() {
    const socialProviders: string[] = [];
    if (this.config.GITHUB_CLIENT_ID) socialProviders.push('github');
    if (this.config.GOOGLE_CLIENT_ID) socialProviders.push('google');
    return {
      socialProviders,
      devMailbox: this.config.EMAIL_TRANSPORT === 'dev-outbox' && this.config.NODE_ENV !== 'production',
      passwordMinLength: 10,
    };
  }
}
