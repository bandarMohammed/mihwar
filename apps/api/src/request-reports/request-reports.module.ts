import { Module } from '@nestjs/common';
import { StubSessionGuard } from '../requests/stub-session.guard';
import { STUB_REQUESTS } from '../requests/stubs/stub-data';
import { RequestReportsController } from './request-reports.controller';
import { REQUEST_REPORTS_REPOSITORY } from './request-reports.repository';
import { RequestReportsService } from './request-reports.service';
import { InMemoryRequestReportsRepository } from './stubs/in-memory-request-reports.repository';

@Module({
  controllers: [RequestReportsController],
  providers: [
    RequestReportsService,
    StubSessionGuard,
    {
      provide: REQUEST_REPORTS_REPOSITORY,
      // TODO(T-001): provide the PostgreSQL repository instead of the in-memory one.
      useFactory: () => new InMemoryRequestReportsRepository(STUB_REQUESTS),
    },
  ],
})
export class RequestReportsModule {}
