import { HttpException } from '@nestjs/common';

/**
 * Every 4xx returns `code` (English) + `messageAr` (text for the screen) — docs/api.md §5.0.
 *
 * TODO(T-002): replace with the shared error format when T-002 (common API
 * response and error rules) is merged.
 */
export class ApiError extends HttpException {
  constructor(status: number, code: string, messageAr: string) {
    super({ code, messageAr }, status);
  }
}
