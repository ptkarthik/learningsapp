import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import type { Db } from '@devskill/db';
import type { Role } from '@devskill/shared';
import { DB } from '../database/tokens.js';
import { IS_PUBLIC, ROLES_KEY, type RequestUser } from '../common/decorators.js';
import { ProblemException } from '../common/problem.js';
import { AUTH, type Auth } from './auth.js';
import { getRoles } from './roles.js';

/** Global guard: resolves the Better Auth session; rejects unauthenticated requests unless @Public(). */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DB) private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest();
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (session) {
      const roles = await getRoles(this.db, session.user.id);
      const user: RequestUser = {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        emailVerified: session.user.emailVerified,
        image: session.user.image ?? null,
        roles,
      };
      req.user = user;
    }
    if (isPublic) return true;
    if (!session) throw new ProblemException(401, 'unauthenticated', 'Sign in required');
    return true;
  }
}

/** Global guard: enforces @Roles(...) after SessionGuard. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;
    const user: RequestUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user) throw new ProblemException(401, 'unauthenticated', 'Sign in required');
    if (!required.some((r) => user.roles.includes(r)))
      throw new ProblemException(403, 'forbidden', 'You do not have permission to do this');
    return true;
  }
}
