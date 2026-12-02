import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ApiError } from './api-error';
import type { AuthenticatedUser } from './request.types';
import { STUB_USERS } from './stubs/stub-data';

export interface AuthedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
}

/**
 * TEMPORARY sign-in for development and tests only.
 * TODO(T-101): replace with the real session guard when T-101 (sign-in and
 * sessions) is merged. Reads a fake user from the `x-stub-user-id` header.
 * It refuses every request when NODE_ENV is `production`, so it can never be
 * used as a real login.
 */
@Injectable()
export class StubSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const unauthorized = () =>
      new ApiError(401, 'UNAUTHENTICATED', 'سجّل الدخول للمتابعة');

    if (process.env.NODE_ENV === 'production') throw unauthorized();

    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers['x-stub-user-id'];
    const user =
      typeof header === 'string'
        ? STUB_USERS.find((u) => u.userId === header)
        : undefined;
    if (!user) throw unauthorized();

    req.user = user;
    return true;
  }
}
