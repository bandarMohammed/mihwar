import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import { paginated, parsePagination, type Page } from '../common/pagination';
import { isAdminPermission } from './admin-permissions';
import { ROLES_REPOSITORY, type RolesRepository } from './roles.repository';
import type {
  PermissionItem,
  PermissionRecord,
  RoleItem,
  RolePermissionsResult,
  SessionUser,
} from './roles.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PageQuery {
  page?: unknown;
  pageSize?: unknown;
}

export interface ListPermissionsQuery extends PageQuery {
  roleId?: unknown;
}

/** T-104 · FR-35 · NFR-04 — listRoles · listPermissions · updateRolePermissions. */
@Injectable()
export class RolesService {
  constructor(
    @Inject(ROLES_REPOSITORY) private readonly repo: RolesRepository,
  ) {}

  /** AC-117: the four fixed roles. There is no operation to create or delete a role. */
  async listRoles(query: PageQuery): Promise<Page<RoleItem>> {
    const { page, pageSize } = parsePagination(query);
    const roles = await this.repo.listRoles();
    const items = roles
      .slice((page - 1) * pageSize, page * pageSize)
      .map((r) => ({ roleId: r.roleId, roleName: r.roleName }));
    return paginated(items, roles.length, page, pageSize);
  }

  /** AC-118: every permission; with `roleId`, each item says if the role has it. */
  async listPermissions(
    query: ListPermissionsQuery,
  ): Promise<Page<PermissionItem>> {
    const { page, pageSize } = parsePagination(query);

    let granted: Set<string> | null = null;
    if (query.roleId !== undefined && query.roleId !== '') {
      if (typeof query.roleId !== 'string' || !UUID.test(query.roleId)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'معرّف الدور غير صحيح');
      }
      const role = await this.repo.findRoleById(query.roleId);
      if (!role) throw roleNotFound();
      granted = new Set(await this.repo.listRolePermissionIds(role.roleId));
    }

    const all = await this.repo.listPermissions();
    const items = all
      .slice((page - 1) * pageSize, page * pageSize)
      .map((p) => toItem(p, granted));
    return paginated(items, all.length, page, pageSize);
  }

  /**
   * AC-119: the full new list replaces the old one (sending it twice gives the
   * same state). Added and removed keys are logged (FR-38).
   */
  async updateRolePermissions(
    actor: SessionUser,
    roleId: string,
    body: unknown,
  ): Promise<RolePermissionsResult> {
    // 404 — the role must exist.
    const role = UUID.test(roleId)
      ? await this.repo.findRoleById(roleId)
      : null;
    if (!role) throw roleNotFound();

    // 400 — a complete list of existing permissions, no duplicates.
    const permissionIds = readPermissionIds(body);
    const all = await this.repo.listPermissions();
    const byId = new Map(all.map((p) => [p.permissionId, p]));
    if (permissionIds.some((id) => !byId.has(id))) {
      throw new ApiError(400, 'UNKNOWN_PERMISSION', 'صلاحية غير موجودة');
    }
    const wanted = new Set(permissionIds);

    // 409 — NFR-04: admin permissions belong to the System Administrator only, and always.
    const isAdminRole = role.roleName === 'system_administrator';
    for (const p of all) {
      if (!isAdminPermission(p.permissionKey)) continue;
      if (!isAdminRole && wanted.has(p.permissionId)) {
        throw new ApiError(
          409,
          'ADMIN_PERMISSION_NOT_ALLOWED',
          'صلاحيات إدارة النظام لمدير النظام فقط',
        );
      }
      if (isAdminRole && !wanted.has(p.permissionId)) {
        throw new ApiError(
          409,
          'ADMIN_PERMISSION_REQUIRED',
          'لا يمكن سحب صلاحيات إدارة النظام من مدير النظام',
        );
      }
    }

    // Log only what changed; a repeated identical call changes nothing and logs nothing.
    const before = new Set(await this.repo.listRolePermissionIds(role.roleId));
    const keyOf = (id: string) => byId.get(id)!.permissionKey;
    const added = [...wanted]
      .filter((id) => !before.has(id))
      .map(keyOf)
      .sort();
    const removed = [...before]
      .filter((id) => !wanted.has(id) && byId.has(id))
      .map(keyOf)
      .sort();

    const log =
      added.length || removed.length
        ? {
            userId: actor.userId,
            action: 'role_permissions_updated',
            details: JSON.stringify({
              roleId: role.roleId,
              roleName: role.roleName,
              added,
              removed,
            }),
            loggedAt: new Date(),
          }
        : null;

    await this.repo.replaceRolePermissions(role.roleId, [...wanted], log);

    return {
      roleId: role.roleId,
      permissions: all
        .filter((p) => wanted.has(p.permissionId))
        .map((p) => toItem(p, null)),
    };
  }
}

function roleNotFound(): ApiError {
  return new ApiError(404, 'ROLE_NOT_FOUND', 'الدور غير موجود');
}

function toItem(
  p: PermissionRecord,
  granted: Set<string> | null,
): PermissionItem {
  const item: PermissionItem = {
    permissionId: p.permissionId,
    permissionKey: p.permissionKey,
    description: p.description,
  };
  if (granted) item.granted = granted.has(p.permissionId);
  return item;
}

function readPermissionIds(body: unknown): string[] {
  const invalid = () =>
    new ApiError(400, 'INVALID_PERMISSION_LIST', 'قائمة الصلاحيات غير صحيحة');
  if (typeof body !== 'object' || body === null) throw invalid();
  const list = (body as { permissionIds?: unknown }).permissionIds;
  if (!Array.isArray(list)) throw invalid();
  if (
    !list.every((id): id is string => typeof id === 'string' && UUID.test(id))
  ) {
    throw invalid();
  }
  if (new Set(list).size !== list.length) {
    throw new ApiError(400, 'DUPLICATE_PERMISSION', 'صلاحية مكررة في القائمة');
  }
  return list;
}
