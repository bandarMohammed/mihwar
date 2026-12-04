import { Module } from '@nestjs/common';
import { PermissionsController, RolesController } from './roles.controller';
import { ROLES_REPOSITORY } from './roles.repository';
import { RolesService } from './roles.service';
import { InMemoryRolesRepository } from './stubs/in-memory-roles.repository';
import { StubPermissionGuard } from './stubs/stub-permission.guard';
import { RolesStubSessionGuard } from './stubs/stub-session.guard';

/** T-104 · الأدوار والصلاحيات (FR-35, NFR-04). */
@Module({
  controllers: [RolesController, PermissionsController],
  providers: [
    RolesService,
    RolesStubSessionGuard,
    StubPermissionGuard,
    {
      provide: ROLES_REPOSITORY,
      // TODO(T-001): provide the PostgreSQL repository instead of the in-memory one.
      useFactory: () => new InMemoryRolesRepository(),
    },
  ],
  exports: [ROLES_REPOSITORY],
})
export class RolesModule {}
