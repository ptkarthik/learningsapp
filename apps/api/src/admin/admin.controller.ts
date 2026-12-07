import { Body, Controller, Delete, Get, Inject, Ip, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ROLES, type Role } from '@devskill/shared';
import { sql, type Db, type DbHandle } from '@devskill/db';
import { CurrentUser, Roles, type RequestUser } from '../common/decorators.js';
import { ProblemException } from '../common/problem.js';
import { RoleChangeDto } from '../me/me.dto.js';
import { AdminService } from './admin.service.js';
import { DB, DB_HANDLE } from '../database/tokens.js';
import { CONFIG, type AppConfig } from '../config.js';

const startedAt = Date.now();

@ApiTags('admin')
@Controller('admin')
@Roles('admin', 'super_admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    @Inject(DB) private readonly db: Db,
    @Inject(DB_HANDLE) private readonly handle: DbHandle,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('users')
  users(@Query('q') q?: string, @Query('cursor') cursor?: string) {
    return this.admin.listUsers(q, cursor);
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Post('users/:id/roles')
  @Roles('super_admin')
  grant(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Body() body: RoleChangeDto,
    @Ip() ip: string,
  ) {
    return this.admin.grantRole(actor, id, body.role, ip);
  }

  @Delete('users/:id/roles/:role')
  @Roles('super_admin')
  revoke(
    @CurrentUser() actor: RequestUser,
    @Param('id') id: string,
    @Param('role') role: string,
    @Ip() ip: string,
  ) {
    if (!(ROLES as readonly string[]).includes(role))
      throw new ProblemException(422, 'invalid_role', 'Unknown role');
    return this.admin.revokeRole(actor, id, role as Role, ip);
  }

  @Get('audit-log')
  audit(@Query('before', new ParseIntPipe({ optional: true })) before?: number) {
    return this.admin.auditLog(before);
  }

  @Get('health')
  async health() {
    const t0 = performance.now();
    let dbOk = true;
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      dbOk = false;
    }
    return {
      status: dbOk ? 'ok' : 'degraded',
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      database: { ok: dbOk, kind: this.handle.kind, latencyMs: Math.round(performance.now() - t0) },
      email: { transport: this.config.EMAIL_TRANSPORT },
      nodeVersion: process.version,
      environment: this.config.NODE_ENV,
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    };
  }
}
