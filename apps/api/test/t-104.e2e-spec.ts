import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { AllExceptionsFilter } from './../src/common/all-exceptions.filter';
import { RolesModule } from './../src/roles/roles.module';
import {
  RequirePermission,
  StubPermissionGuard,
} from './../src/roles/stubs/stub-permission.guard';
import { RolesStubSessionGuard } from './../src/roles/stubs/stub-session.guard';
import {
  STUB_PERMISSIONS,
  STUB_ROLES,
  STUB_SESSION_USERS,
} from './../src/roles/stubs/stub-roles-data';

// Uses the temporary stub users and in-memory data of T-104.
// TODO(T-101 · T-102 · T-001): switch to real sign-in, the shared permission
// check and the real database when they are merged.
const ADMIN = STUB_SESSION_USERS[0].userId;
const EMPLOYEE = STUB_SESSION_USERS[1].userId;
const MANAGER = STUB_SESSION_USERS[2].userId;
const TOP = STUB_SESSION_USERS[3].userId;
const EMPLOYEE_ROLE = STUB_ROLES[0].roleId;

interface ListBody<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
interface ErrorBody {
  code?: string;
  messageAr?: string;
}

const idOf = (key: string) =>
  STUB_PERMISSIONS.find((p) => p.permissionKey === key)!.permissionId;

describe('Roles and permissions API (e2e) — T-104', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('T-104 AC-117: GET /roles returns the four roles in the list shape', async () => {
    const res = await request(app.getHttpServer())
      .get('/roles')
      .set('x-stub-user-id', ADMIN)
      .expect(200);
    const body = res.body as ListBody<{ roleName: string }>;
    expect(body.total).toBe(4);
    expect(body.page).toBe(1);
    expect(body.items).toHaveLength(4);
  });

  it('T-104 AC-117: there is no endpoint to create or delete a role', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/roles')
      .set('x-stub-user-id', ADMIN)
      .send({ roleName: 'auditor' })
      .expect(404);
    await request(server)
      .delete(`/roles/${EMPLOYEE_ROLE}`)
      .set('x-stub-user-id', ADMIN)
      .expect(404);
  });

  it('T-104 AC-118: GET /permissions?roleId= adds granted; unknown roleId → 404', async () => {
    const res = await request(app.getHttpServer())
      .get(`/permissions?roleId=${EMPLOYEE_ROLE}&pageSize=100`)
      .set('x-stub-user-id', ADMIN)
      .expect(200);
    const body = res.body as ListBody<{
      permissionKey: string;
      granted: boolean;
    }>;
    expect(
      body.items.find((p) => p.permissionKey === 'createRequest')!.granted,
    ).toBe(true);

    const missing = await request(app.getHttpServer())
      .get('/permissions?roleId=00000000-0000-4000-8000-00000000ffff')
      .set('x-stub-user-id', ADMIN)
      .expect(404);
    expect((missing.body as ErrorBody).code).toBe('ROLE_NOT_FOUND');
  });

  it('T-104 AC-119: PUT twice gives the same answer; bad list 400; admin rule 409', async () => {
    const server = app.getHttpServer();
    const list = { permissionIds: [idOf('createRequest'), idOf('askAi')] };
    const a = await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send(list)
      .expect(200);
    const b = await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send(list)
      .expect(200);
    expect(a.body).toEqual(b.body);

    const dup = await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send({ permissionIds: [idOf('askAi'), idOf('askAi')] })
      .expect(400);
    expect((dup.body as ErrorBody).messageAr).toBeTruthy();

    const admin = await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send({ permissionIds: [idOf('updateRolePermissions')] })
      .expect(409);
    expect((admin.body as ErrorBody).code).toBe('ADMIN_PERMISSION_NOT_ALLOWED');
  });

  it('T-104 NFR-04: other roles get 403, and no sign-in gets 401', async () => {
    const server = app.getHttpServer();
    for (const user of [EMPLOYEE, MANAGER, TOP]) {
      await request(server)
        .get('/roles')
        .set('x-stub-user-id', user)
        .expect(403);
      await request(server)
        .get('/permissions')
        .set('x-stub-user-id', user)
        .expect(403);
      await request(server)
        .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
        .set('x-stub-user-id', user)
        .send({ permissionIds: [] })
        .expect(403);
    }
    await request(server).get('/roles').expect(401);
  });
});

// A test-only endpoint protected by the same permission check, to show AC-120
// on an operation a non-admin role holds (`listMyRequests` for the Employee).
@Controller('t104-probe')
@UseGuards(RolesStubSessionGuard, StubPermissionGuard)
class ProbeController {
  @Get()
  @RequirePermission('listMyRequests')
  probe() {
    return { ok: true };
  }
}

describe('Role permission change applies on the next call (e2e) — T-104', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [RolesModule],
      controllers: [ProbeController],
      providers: [
        RolesStubSessionGuard,
        StubPermissionGuard,
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('T-104 AC-120: removing a permission makes the server answer 403 for that operation', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/t104-probe')
      .set('x-stub-user-id', EMPLOYEE)
      .expect(200);

    const current = await request(server)
      .get(`/permissions?roleId=${EMPLOYEE_ROLE}&pageSize=100`)
      .set('x-stub-user-id', ADMIN)
      .expect(200);
    const keep = (
      current.body as ListBody<{
        permissionId: string;
        permissionKey: string;
        granted: boolean;
      }>
    ).items
      .filter((p) => p.granted && p.permissionKey !== 'listMyRequests')
      .map((p) => p.permissionId);

    await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send({ permissionIds: keep })
      .expect(200);

    const res = await request(server)
      .get('/t104-probe')
      .set('x-stub-user-id', EMPLOYEE)
      .expect(403);
    expect((res.body as ErrorBody).code).toBe('FORBIDDEN');

    // Giving it back works again from the next call.
    await request(server)
      .put(`/roles/${EMPLOYEE_ROLE}/permissions`)
      .set('x-stub-user-id', ADMIN)
      .send({ permissionIds: [...keep, idOf('listMyRequests')] })
      .expect(200);
    await request(server)
      .get('/t104-probe')
      .set('x-stub-user-id', EMPLOYEE)
      .expect(200);
  });
});
