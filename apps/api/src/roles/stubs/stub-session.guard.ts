import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error';
import type { SessionUser } from '../roles.types';
import { STUB_SESSION_USERS } from './stub-roles-data';

export interface SessionRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: SessionUser;
}

/**
 * TEMPORARY sign-in for development and tests only.
 * TODO(T-101): replace with the real session guard when T-101 (sign-in and
 * sessions) is merged. Reads a fake user from the `x-stub-user-id` header
 * (same header as the T-203 stub). It refuses every call when NODE_ENV is
 * `production`, so it can never work as a real login.
 */
@Injectable()
export class RolesStubSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const unauthorized = () =>
      new ApiError(401, 'UNAUTHENTICATED', 'سجّل الدخول للمتابعة');

    if (process.env.NODE_ENV === 'production') throw unauthorized();

    const req = context.switchToHttp().getRequest<SessionRequest>();
    const header = req.headers['x-stub-user-id'];
    const user =
      typeof header === 'string'
        ? STUB_SESSION_USERS.find((u) => u.userId === header)
        : undefined;
    if (!user) throw unauthorized();

    req.user = user;
    return true;
  }
}
