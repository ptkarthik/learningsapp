import { Inject, Injectable } from '@nestjs/common';
import { auditLog, type Db } from '@devskill/db';
import { DB } from '../database/tokens.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  diff?: unknown;
  ip?: string;
}

@Injectable()
export class AuditService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async record(e: AuditEntry): Promise<void> {
    await this.db.insert(auditLog).values({
      actorId: e.actorId,
      action: e.action,
      entityType: e.entityType ?? null,
      entityId: e.entityId ?? null,
      diff: (e.diff ?? null) as never,
      ip: e.ip ?? null,
    });
  }
}
