// T-104 · Roles and permissions (FR-35, NFR-04). Names from docs/glossary.md only.

/** The four fixed roles (glossary §2 · database.md 3.1 · Q-4101). */
export const ROLE_NAMES = [
  'employee',
  'department_manager',
  'top_management',
  'system_administrator',
] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

/** A row of `roles` (database.md 3.1). */
export interface RoleRecord {
  roleId: string;
  roleName: RoleName;
}

/** A row of `permissions` (database.md 3.2). `permissionKey` = operationId in docs/api.md. */
export interface PermissionRecord {
  permissionId: string;
  permissionKey: string;
  description: string | null;
}

/** A row to write in `system_logs` (database.md 3.11). */
export interface SystemLogEntry {
  userId: string | null;
  action: string;
  details: string | null;
  loggedAt: Date;
}

/** The signed-in user, taken from the session (never from the body or query). */
export interface SessionUser {
  userId: string;
  name: string;
  role: RoleName;
  departmentId: string | null;
}

// ---- API answers (docs/api.md: listRoles · listPermissions · updateRolePermissions) ----

export interface RoleItem {
  roleId: string;
  roleName: RoleName;
}

export interface PermissionItem {
  permissionId: string;
  permissionKey: string;
  description: string | null;
  /** Only when `roleId` was sent to listPermissions. */
  granted?: boolean;
}

export interface RolePermissionsResult {
  roleId: string;
  permissions: PermissionItem[];
}
