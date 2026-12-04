import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { toErrorResponse } from './api-error';

/** T-002 · AC-005: one place that shapes every error answer. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = toErrorResponse(exception);
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
