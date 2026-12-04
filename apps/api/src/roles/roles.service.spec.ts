import { ApiError } from '../common/api-error';
import { ADMIN_PERMISSION_KEYS } from './admin-permissions';
import { RolesService } from './roles.service';
import { InMemoryRolesRepository } from './stubs/in-memory-roles.repository';
import {
  STUB_PERMISSIONS,
  STUB_ROLES,
  STUB_SESSION_USERS,
} from './stubs/stub-roles-data';

// Uses the temporary in-memory data. TODO(T-001): run against the real database too.
const ADMIN_USER = STUB_SESSION_USERS[0];
const EMPLOYEE_ROLE = STUB_ROLES[0];
const ADMIN_ROLE = STUB_ROLES[3];
const MISSING_ID = '00000000-0000-4000-8000-00000000ffff';

const idOf = (key: string) =>
  STUB_PERMISSIONS.find((p) => p.permissionKey === key)!.permissionId;
const adminIds = () =>
  STUB_PERMISSIONS.filter((p) =>
    ADMIN_PERMISSION_KEYS.has(p.permissionKey),
  ).map((p) => p.permissionId);

async function apiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error('expected an ApiError');
}

describe('RolesService — T-104', () => {
  let repo: InMemoryRolesRepository;
  let service: RolesService;

  beforeEach(() => {
    repo = new InMemoryRolesRepository();
    service = new RolesService(repo);
  });

  it('T-104 AC-117: listRoles returns exactly the four fixed roles', async () => {
    const page = await service.listRoles({});
    expect(page.total).toBe(4);
    expect(page.items.map((r) => r.roleName).sort()).toEqual([
      'department_manager',
      'employee',
      'system_administrator',
      'top_management',
    ]);
    expect(Object.keys(page.items[0]).sort()).toEqual(['roleId', 'roleName']);
  });

  it('T-104 AC-117: the service has no operation to create or delete a role', () => {
    const methods = Object.getOwnPropertyNames(RolesService.prototype);
    expect(methods.filter((m) => /create|delete|remove|add/i.test(m))).toEqual(
      [],
    );
  });

  it('T-104 AC-118: listPermissions returns permissionKey = operationId, without granted', async () => {
    const page = await service.listPermissions({ pageSize: 100 });
    expect(page.total).toBe(STUB_PERMISSIONS.length);
    const keys = page.items.map((p) => p.permissionKey);
    expect(keys).toContain('updateRolePermissions');
    expect(keys).toContain('createRequest');
    expect(page.items.every((p) => p.granted === undefined)).toBe(true);
  });

  it('T-104 AC-118: with roleId each permission says if it is granted', async () => {
    const page = await service.listPermissions({
      roleId: EMPLOYEE_ROLE.roleId,
      pageSize: 100,
    });
    const granted = (key: string) =>
      page.items.find((p) => p.permissionKey === key)!.granted;
    expect(granted('createRequest')).toBe(true);
    expect(granted('listUsers')).toBe(false);
  });

  it('T-104 AC-118: unknown roleId → 404, malformed roleId → 400', async () => {
    expect(
      (await apiError(service.listPermissions({ roleId: MISSING_ID }))).status,
    ).toBe(404);
    expect(
      (await apiError(service.listPermissions({ roleId: 'abc' }))).status,
    ).toBe(400);
  });

  it('T-104 AC-119: the full list replaces the old one, and sending it twice gives the same state', async () => {
    const list = [idOf('createRequest'), idOf('listMyRequests')];
    const first = await service.updateRolePermissions(
      ADMIN_USER,
      EMPLOYEE_ROLE.roleId,
      { permissionIds: list },
    );
    const second = await service.updateRolePermissions(
      ADMIN_USER,
      EMPLOYEE_ROLE.roleId,
      { permissionIds: list },
    );
    expect(first).toEqual(second);
    expect(first.permissions.map((p) => p.permissionKey).sort()).toEqual([
      'createRequest',
      'listMyRequests',
    ]);
    expect(
      (await repo.listRolePermissionIds(EMPLOYEE_ROLE.roleId)).sort(),
    ).toEqual([...list].sort());
  });

  it('T-104 AC-119: duplicates, unknown ids or a bad body → 400', async () => {
    const id = idOf('createRequest');
    const bodies: unknown[] = [
      { permissionIds: [id, id] },
      { permissionIds: [MISSING_ID] },
      { permissionIds: ['not-a-uuid'] },
      { permissionIds: 'x' },
      {},
      null,
    ];
    for (const body of bodies) {
      const err = await apiError(
        service.updateRolePermissions(ADMIN_USER, EMPLOYEE_ROLE.roleId, body),
      );
      expect(err.status).toBe(400);
    }
  });

  it('T-104 AC-119: unknown role → 404', async () => {
    const err = await apiError(
      service.updateRolePermissions(ADMIN_USER, MISSING_ID, {
        permissionIds: [],
      }),
    );
    expect(err.status).toBe(404);
  });

  it('T-104 AC-119: granting an admin permission to another role → 409', async () => {
    const err = await apiError(
      service.updateRolePermissions(ADMIN_USER, EMPLOYEE_ROLE.roleId, {
        permissionIds: [idOf('listUsers')],
      }),
    );
    expect(err.status).toBe(409);
    expect(err.code).toBe('ADMIN_PERMISSION_NOT_ALLOWED');
  });

  it('T-104 AC-119: removing an admin permission from the System Administrator → 409', async () => {
    const withoutOne = adminIds().filter((id) => id !== idOf('listSystemLogs'));
    const err = await apiError(
      service.updateRolePermissions(ADMIN_USER, ADMIN_ROLE.roleId, {
        permissionIds: withoutOne,
      }),
    );
    expect(err.status).toBe(409);
    expect(err.code).toBe('ADMIN_PERMISSION_REQUIRED');
  });

  it('T-104 AC-119: added and removed keys are logged; an identical call logs nothing', async () => {
    const before = await repo.listRolePermissionIds(EMPLOYEE_ROLE.roleId);
    const next = before
      .filter((id) => id !== idOf('closeRequest'))
      .concat([idOf('listKpis')]);

    await service.updateRolePermissions(ADMIN_USER, EMPLOYEE_ROLE.roleId, {
      permissionIds: next,
    });
    expect(repo.logs).toHaveLength(1);
    const log = repo.logs[0];
    expect(log.action).toBe('role_permissions_updated');
    expect(log.userId).toBe(ADMIN_USER.userId);
    expect(JSON.parse(log.details!)).toEqual({
      roleId: EMPLOYEE_ROLE.roleId,
      roleName: 'employee',
      added: ['listKpis'],
      removed: ['closeRequest'],
    });

    await service.updateRolePermissions(ADMIN_USER, EMPLOYEE_ROLE.roleId, {
      permissionIds: next,
    });
    expect(repo.logs).toHaveLength(1);
  });
});
