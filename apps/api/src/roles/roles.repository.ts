import type {
  PermissionRecord,
  RoleName,
  RoleRecord,
  SystemLogEntry,
} from './roles.types';

/** Nest injection token for the repository. */
export const ROLES_REPOSITORY = Symbol('ROLES_REPOSITORY');

/**
 * Data access for `roles`, `permissions`, `role_permissions` and the
 * `system_logs` row that goes with a change (database.md 3.1 – 3.3, 3.11).
 *
 * TODO(T-001): add the PostgreSQL implementation when the database is merged.
 * Until then the in-memory one in ./stubs is used.
 */
export interface RolesRepository {
  /** The roles, in a stable order. */
  listRoles(): Promise<RoleRecord[]>;
  findRoleById(roleId: string): Promise<RoleRecord | null>;
  findRoleByName(roleName: RoleName): Promise<RoleRecord | null>;

  /** Every permission, ordered by permission_key. */
  listPermissions(): Promise<PermissionRecord[]>;

  /** permission_ids granted to the role. */
  listRolePermissionIds(roleId: string): Promise<string[]>;

  /** Read on every protected call, so a change applies at the next call (AC-120). */
  roleHasPermission(
    roleName: RoleName,
    permissionKey: string,
  ): Promise<boolean>;

  /**
   * Replaces the role's whole permission list and writes `log` (if given)
   * in ONE transaction: both happen or neither does (NFR-06, NFR-12).
   */
  replaceRolePermissions(
    roleId: string,
    permissionIds: string[],
    log: SystemLogEntry | null,
  ): Promise<void>;
}
