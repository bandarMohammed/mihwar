/**
 * T-104 · AC-119 · NFR-04: the System Administrator–only permissions.
 *
 * docs/api.md §0: "System Administrator only (NFR-04): user, department, role,
 * setting and log operations." These are those operations, by operationId.
 * `importCompanyData` is not here: its role is still open (⚠️ Q-4401).
 *
 * - They can never be granted to another role (409).
 * - They can never be removed from the System Administrator (409).
 */
export const ADMIN_PERMISSION_KEYS: ReadonlySet<string> = new Set([
  // users
  'listUsers',
  'createUser',
  'getUser',
  'updateUser',
  'deactivateUser',
  'resetUserPassword',
  // roles and permissions
  'listRoles',
  'listPermissions',
  'updateRolePermissions',
  // settings
  'listSettings',
  'updateSetting',
  // departments
  'listDepartments',
  'createDepartment',
  'updateDepartment',
  'deactivateDepartment',
  // system logs
  'listSystemLogs',
  'getSystemLog',
]);

export function isAdminPermission(permissionKey: string): boolean {
  return ADMIN_PERMISSION_KEYS.has(permissionKey);
}
