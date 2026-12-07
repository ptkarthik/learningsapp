import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  auditLog,
  desc,
  eq,
  inArray,
  learnerProfiles,
  lt,
  or,
  sql,
  userRoles,
  users,
  type Db,
} from '@devskill/db';
import type { AdminUserDto, AuditEntryDto, Paginated, Role } from '@devskill/shared';
import { DB } from '../database/tokens.js';
import { ProblemException } from '../common/problem.js';
import { AuditService } from '../common/audit.service.js';
import type { RequestUser } from '../common/decorators.js';

const encode = (createdAt: Date, id: string) =>
  Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url');
function decode(cursor: string): { createdAt: Date; id: string } {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime()))
    throw new ProblemException(400, 'invalid_cursor', 'Invalid cursor');
  return { createdAt, id };
}

@Injectable()
export class AdminService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  async listUsers(
    q: string | undefined,
    cursor: string | undefined,
    limit = 25,
  ): Promise<Paginated<AdminUserDto>> {
    const filters = [];
    if (q && q.trim()) {
      const like = `%${q
        .trim()
        .toLowerCase()
        .replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      filters.push(or(sql`lower(${users.email}) like ${like}`, sql`lower(${users.name}) like ${like}`));
    }
    if (cursor) {
      const c = decode(cursor);
      filters.push(
        or(lt(users.createdAt, c.createdAt), and(eq(users.createdAt, c.createdAt), lt(users.id, c.id))),
      );
    }
    const rows = await this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
        onboardedAt: learnerProfiles.onboardingCompletedAt,
      })
      .from(users)
      .leftJoin(learnerProfiles, eq(learnerProfiles.userId, users.id))
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const roleRows = page.length
      ? await this.db
          .select()
          .from(userRoles)
          .where(
            inArray(
              userRoles.userId,
              page.map((r) => r.id),
            ),
          )
      : [];
    const items = page.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      emailVerified: r.emailVerified,
      createdAt: r.createdAt.toISOString(),
      onboardingComplete: r.onboardedAt !== null,
      roles: roleRows.filter((x) => x.userId === r.id).map((x) => x.role),
    }));
    const last = page.at(-1);
    return { items, nextCursor: rows.length > limit && last ? encode(last.createdAt, last.id) : null };
  }

  private async assertUser(id: string) {
    const [u] = await this.db.select({ id: users.id }).from(users).where(eq(users.id, id));
    if (!u) throw new ProblemException(404, 'user_not_found', 'User not found');
  }

  async grantRole(actor: RequestUser, userId: string, role: Role, ip?: string) {
    await this.assertUser(userId);
    await this.db.insert(userRoles).values({ userId, role, grantedBy: actor.id }).onConflictDoNothing();
    await this.audit.record({
      actorId: actor.id,
      action: 'role.granted',
      entityType: 'user',
      entityId: userId,
      diff: { role },
      ip,
    });
    return { userId, role, granted: true };
  }

  async revokeRole(actor: RequestUser, userId: string, role: Role, ip?: string) {
    await this.assertUser(userId);
    if (role === 'learner')
      throw new ProblemException(409, 'role_required', 'The learner role cannot be removed');
    if (role === 'super_admin' && userId === actor.id)
      throw new ProblemException(409, 'self_lockout', 'You cannot remove your own super_admin role');
    await this.db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
    await this.audit.record({
      actorId: actor.id,
      action: 'role.revoked',
      entityType: 'user',
      entityId: userId,
      diff: { role },
      ip,
    });
    return { userId, role, granted: false };
  }

  async auditLog(before: number | undefined, limit = 50): Promise<Paginated<AuditEntryDto>> {
    const rows = await this.db
      .select({
        id: auditLog.id,
        actorId: auditLog.actorId,
        actorEmail: users.email,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        diff: auditLog.diff,
        at: auditLog.at,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(before ? lt(auditLog.id, before) : undefined)
      .orderBy(desc(auditLog.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return {
      items: page.map((r) => ({ ...r, at: r.at.toISOString() })),
      nextCursor: rows.length > limit ? String(page.at(-1)!.id) : null,
    };
  }

  async stats() {
    const [row] = await this.db
      .select({
        users: sql<number>`count(*)::int`,
        verified: sql<number>`count(*) filter (where ${users.emailVerified})::int`,
        last7Days: sql<number>`count(*) filter (where ${users.createdAt} > now() - interval '7 days')::int`,
      })
      .from(users);
    const [onb] = await this.db
      .select({
        onboarded: sql<number>`count(*) filter (where ${learnerProfiles.onboardingCompletedAt} is not null)::int`,
      })
      .from(learnerProfiles);
    return { ...row!, onboarded: onb?.onboarded ?? 0 };
  }
}
