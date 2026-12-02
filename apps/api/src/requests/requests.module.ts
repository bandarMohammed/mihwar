import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller';
import { REQUESTS_REPOSITORY } from './requests.repository';
import { RequestsService } from './requests.service';
import { StubSessionGuard } from './stub-session.guard';
import { InMemoryRequestsRepository } from './stubs/in-memory-requests.repository';
import { STUB_HISTORY, STUB_REQUESTS } from './stubs/stub-data';

@Module({
  controllers: [RequestsController],
  providers: [
    RequestsService,
    StubSessionGuard,
    {
      provide: REQUESTS_REPOSITORY,
      // TODO(T-001): provide the PostgreSQL repository instead of the in-memory one.
      useFactory: () =>
        new InMemoryRequestsRepository(STUB_REQUESTS, STUB_HISTORY),
    },
  ],
})
export class RequestsModule {}
