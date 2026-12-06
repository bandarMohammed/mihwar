import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import {
  StubSessionGuard,
  type AuthedRequest,
} from '../requests/stub-session.guard';
import {
  RequestReportsService,
  type RequestStatusReport,
  type StatusReportQuery,
} from './request-reports.service';

// TODO(T-101): swap StubSessionGuard for the real session guard.
// ⚠️ Route order: `GET /requests/status-report` must be registered BEFORE
// `GET /requests/:requestId` of T-203, or "status-report" is read as a request id.
// That is why RequestReportsModule is imported before RequestsModule in AppModule.
@Controller('requests')
@UseGuards(StubSessionGuard)
export class RequestReportsController {
  constructor(private readonly service: RequestReportsService) {}

  @Get('status-report')
  getRequestStatusReport(
    @Req() req: AuthedRequest,
    @Query() query: StatusReportQuery,
  ): Promise<RequestStatusReport> {
    if (!req.user) throw new ApiError(401);
    return this.service.getRequestStatusReport(req.user, query);
  }
}
