import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiError } from '../common/api-error';
import {
  StubSessionGuard,
  type AuthedRequest,
} from '../requests/stub-session.guard';
import {
  RequestClosingService,
  type CloseRequestBody,
  type CloseRequestResult,
} from './request-closing.service';

// TODO(T-101): swap StubSessionGuard for the real session guard.
@Controller('requests')
@UseGuards(StubSessionGuard)
export class RequestClosingController {
  constructor(private readonly service: RequestClosingService) {}

  @Post(':requestId/close')
  @HttpCode(200) // docs/api.md: Response 200
  closeRequest(
    @Req() req: AuthedRequest,
    @Param('requestId') requestId: string,
    @Body() body: CloseRequestBody | undefined,
  ): Promise<CloseRequestResult> {
    if (!req.user) throw new ApiError(401);
    return this.service.closeRequest(req.user, requestId, body);
  }
}
