import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { RequestReportsModule } from './request-reports/request-reports.module';
import { RequestsModule } from './requests/requests.module';

@Module({
  // RequestReportsModule first: `GET /requests/status-report` must be registered
  // before `GET /requests/:requestId` (T-203).
  imports: [RequestReportsModule, RequestsModule],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
