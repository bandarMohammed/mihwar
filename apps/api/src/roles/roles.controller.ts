import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiError } from '../common/api-error';
import type { Page } from '../common/pagination';
import {
  RolesService,
  type ListPermissionsQuery,
  type PageQuery,
} from './roles.service';
import type {
  PermissionItem,
  RoleItem,
  RolePermissionsResult,
  SessionUser,
} from './roles.types';
import {
  RequirePermission,
  StubPermissionGuard,
} from './stubs/stub-permission.guard';
import {
  RolesStubSessionGuard,
  type SessionRequest,
} from './stubs/stub-session.guard';

// TODO(T-101): swap RolesStubSessionGuard for the real session guard.
// TODO(T-102): swap StubPermissionGuard / RequirePermission for the shared permission check.

/** listRoles · updateRolePermissions — no create or delete operation (AC-117). */
@Controller('roles')
@UseGuards(RolesStubSessionGuard, StubPermissionGuard)
export class RolesController {
  constructor(private readonly service: RolesService) {}

  @Get()
  @RequirePermission('listRoles')
  listRoles(@Query() query: PageQuery): Promise<Page<RoleItem>> {
    return this.service.listRoles(query);
  }

  @Put(':roleId/permissions')
  @RequirePermission('updateRolePermissions')
  updateRolePermissions(
    @Req() req: SessionRequest,
    @Param('roleId') roleId: string,
    @Body() body: unknown,
  ): Promise<RolePermissionsResult> {
    return this.service.updateRolePermissions(currentUser(req), roleId, body);
  }
}

/** listPermissions */
@Controller('permissions')
@UseGuards(RolesStubSessionGuard, StubPermissionGuard)
export class PermissionsController {
  constructor(private readonly service: RolesService) {}

  @Get()
  @RequirePermission('listPermissions')
  listPermissions(
    @Query() query: ListPermissionsQuery,
  ): Promise<Page<PermissionItem>> {
    return this.service.listPermissions(query);
  }
}

function currentUser(req: SessionRequest): SessionUser {
  if (!req.user)
    throw new ApiError(401, 'UNAUTHENTICATED', 'سجّل الدخول للمتابعة');
  return req.user;
}
