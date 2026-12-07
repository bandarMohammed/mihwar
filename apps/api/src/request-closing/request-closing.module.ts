import { Module } from '@nestjs/common';
import { StubSessionGuard } from '../requests/stub-session.guard';
import { AUTO_CLOSE_SETTINGS } from './auto-close-settings';
import { AutoCloseScheduler } from './auto-close.scheduler';
import { AutoCloseService } from './auto-close.service';
import { REQUEST_CLOSING_REPOSITORY } from './request-closing.repository';
import { RequestClosingController } from './request-closing.controller';
import { RequestClosingService } from './request-closing.service';
import {
  CLOSING_STUB_HISTORY,
  CLOSING_STUB_REQUESTS,
} from './stubs/closing-stub-data';
import { InMemoryRequestClosingRepository } from './stubs/in-memory-request-closing.repository';
import { InMemorySystemLogWriter } from './stubs/in-memory-system-log.writer';
import { StubAutoCloseSettings } from './stubs/stub-auto-close-settings';
import { SYSTEM_LOG_WRITER } from './system-log-writer';

@Module({
  controllers: [RequestClosingController],
  providers: [
    RequestClosingService,
    AutoCloseService,
    AutoCloseScheduler,
    StubSessionGuard,
    {
      provide: REQUEST_CLOSING_REPOSITORY,
      // TODO(T-001): provide the PostgreSQL repository instead of the in-memory one.
      useFactory: () =>
        new InMemoryRequestClosingRepository(
          CLOSING_STUB_REQUESTS,
          CLOSING_STUB_HISTORY,
        ),
    },
    {
      provide: AUTO_CLOSE_SETTINGS,
      // TODO(T-105): provide the real system-settings reader.
      useFactory: () => new StubAutoCloseSettings(3),
    },
    {
      provide: SYSTEM_LOG_WRITER,
      // TODO(T-001): provide the real `system_logs` writer.
      useFactory: () => new InMemorySystemLogWriter(),
    },
  ],
})
export class RequestClosingModule {}
