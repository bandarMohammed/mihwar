import type { RolesRepository } from '../roles.repository';
import type {
  PermissionRecord,
  RoleName,
  RoleRecord,
  SystemLogEntry,
} from '../roles.types';
import {
  STUB_PERMISSIONS,
  STUB_ROLES,
  stubRolePermissions,
} from './stub-roles-data';

/**
 * TEMPORARY in-memory data for development and tests.
 * TODO(T-001): replace with the PostgreSQL repository when T-001 is merged.
 */
export class InMemoryRolesRepository implements RolesRepository {
  readonly logs: SystemLogEntry[] = [];
  private readonly grants: Map<string, Set<string>>;

  constructor(
    private readonly roles: RoleRecord[] = STUB_ROLES,
    private readonly permissions: PermissionRecord[] = STUB_PERMISSIONS,
    grants: Map<string, Set<string>> = stubRolePermissions(),
  ) {
    this.grants = grants;
  }

  listRoles(): Promise<RoleRecord[]> {
    return Promise.resolve(this.roles.map((r) => ({ ...r })));
  }

  findRoleById(roleId: string): Promise<RoleRecord | null> {
    const role = this.roles.find((r) => r.roleId === roleId);
    return Promise.resolve(role ? { ...role } : null);
  }

  findRoleByName(roleName: RoleName): Promise<RoleRecord | null> {
    const role = this.roles.find((r) => r.roleName === roleName);
    return Promise.resolve(role ? { ...role } : null);
  }

  listPermissions(): Promise<PermissionRecord[]> {
    const sorted = [...this.permissions].sort((a, b) =>
      a.permissionKey.localeCompare(b.permissionKey),
    );
    return Promise.resolve(sorted.map((p) => ({ ...p })));
  }

  listRolePermissionIds(roleId: string): Promise<string[]> {
    return Promise.resolve([...(this.grants.get(roleId) ?? [])]);
  }

  roleHasPermission(
    roleName: RoleName,
    permissionKey: string,
  ): Promise<boolean> {
    const role = this.roles.find((r) => r.roleName === roleName);
    const permission = this.permissions.find(
      (p) => p.permissionKey === permissionKey,
    );
    if (!role || !permission) return Promise.resolve(false);
    return Promise.resolve(
      this.grants.get(role.roleId)?.has(permission.permissionId) ?? false,
    );
  }

  replaceRolePermissions(
    roleId: string,
    permissionIds: string[],
    log: SystemLogEntry | null,
  ): Promise<void> {
    // In memory both lines run together; the real repository uses one transaction.
    this.grants.set(roleId, new Set(permissionIds));
    if (log) this.logs.push(log);
    return Promise.resolve();
  }
}
