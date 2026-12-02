import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import type {
  EmployeeRequestListItem,
  EmployeeRequestView,
  Page,
  RequestHistoryItem,
} from './request.types';
import { RequestsService, type ListMyRequestsQuery } from './requests.service';
import { StubSessionGuard, type AuthedRequest } from './stub-session.guard';
import { ApiError } from './api-error';

// TODO(T-101): swap StubSessionGuard for the real session guard.
@Controller('requests')
@UseGuards(StubSessionGuard)
export class RequestsController {
  constructor(private readonly service: RequestsService) {}

  // `mine` is declared before `:requestId` so it is not read as an id.
  @Get('mine')
  listMyRequests(
    @Req() req: AuthedRequest,
    @Query() query: ListMyRequestsQuery,
  ): Promise<Page<EmployeeRequestListItem>> {
    return this.service.listMyRequests(currentUser(req), query);
  }

  @Get(':requestId')
  getRequest(
    @Req() req: AuthedRequest,
    @Param('requestId') requestId: string,
  ): Promise<EmployeeRequestView> {
    return this.service.getRequest(currentUser(req), requestId);
  }

  @Get(':requestId/history')
  getRequestHistory(
    @Req() req: AuthedRequest,
    @Param('requestId') requestId: string,
  ): Promise<{ items: RequestHistoryItem[] }> {
    return this.service.getRequestHistory(currentUser(req), requestId);
  }
}

function currentUser(req: AuthedRequest) {
  if (!req.user)
    throw new ApiError(401, 'UNAUTHENTICATED', 'سجّل الدخول للمتابعة');
  return req.user;
}
