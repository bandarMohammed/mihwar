import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiError } from '../../common/api-error';
import { ROLES_REPOSITORY, type RolesRepository } from '../roles.repository';
import type { SessionRequest } from './stub-session.guard';

export const PERMISSION_KEY = 'mihwar:permission';

/** The permission (= operationId) an endpoint needs. */
export const RequirePermission = (permissionKey: string) =>
  SetMetadata(PERMISSION_KEY, permissionKey);

/**
 * TEMPORARY permission check for T-104 only.
 * TODO(T-102): replace with the shared server permission check when T-102 is
 * merged. It reads `role_permissions` on every call (no cache), so a change
 * made by updateRolePermissions applies from the next call (AC-120).
 * Runs after the session guard; no user → 401, permission missing → 403.
 */
@Injectable()
export class StubPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ROLES_REPOSITORY) private readonly repo: RolesRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissionKey = this.reflector.getAllAndOverride<string | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    // Fail closed: an endpoint without a declared permission is refused.
    if (!permissionKey) throw new ApiError(403);

    const user = context.switchToHttp().getRequest<SessionRequest>().user;
    if (!user)
      throw new ApiError(401, 'UNAUTHENTICATED', 'سجّل الدخول للمتابعة');

    if (!(await this.repo.roleHasPermission(user.role, permissionKey))) {
      throw new ApiError(403);
    }
    return true;
  }
}
