import { Inject, Injectable, Logger } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import type {
  AuthenticatedUser,
  EmployeeRequestView,
  RequestHistoryItem,
} from '../requests/request.types';
import { toEmployeeView, toHistoryItem } from '../requests/requests.service';
import {
  REQUEST_CLOSING_REPOSITORY,
  type RequestClosingRepository,
} from './request-closing.repository';
import {
  ACTION_REQUEST_CLOSED,
  SYSTEM_LOG_WRITER,
  type SystemLogWriter,
} from './system-log-writer';

export interface CloseRequestBody {
  note?: unknown;
}

export interface CloseRequestResult {
  request: EmployeeRequestView;
  historyItem: RequestHistoryItem;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_RESOLVED = () =>
  new ApiError(409, 'REQUEST_NOT_RESOLVED', 'الطلب مو بحالة «مكتمل»');

@Injectable()
export class RequestClosingService {
  private readonly logger = new Logger(RequestClosingService.name);

  constructor(
    @Inject(REQUEST_CLOSING_REPOSITORY)
    private readonly repository: RequestClosingRepository,
    @Inject(SYSTEM_LOG_WRITER) private readonly systemLog: SystemLogWriter,
  ) {}

  /** `closeRequest` — POST /requests/{requestId}/close (FR-15 · AC-235). */
  async closeRequest(
    user: AuthenticatedUser,
    requestId: string,
    body: CloseRequestBody | undefined,
    now: Date = new Date(),
  ): Promise<CloseRequestResult> {
    // TODO(T-102): replace with the shared permission check when T-102 is merged.
    if (user.role !== 'employee') throw new ApiError(403);
    if (!UUID.test(requestId)) {
      throw new ApiError(400, 'INVALID_REQUEST_ID', 'معرّف الطلب غير صحيح');
    }
    const note = parseNote(body?.note);

    const record = await this.repository.findById(requestId);
    if (!record) {
      throw new ApiError(404, 'REQUEST_NOT_FOUND', 'الطلب غير موجود');
    }
    // AC-235 asks for 403 on another employee's request (api.md: "403 طلب موظف آخر").
    if (record.employeeId !== user.userId) throw new ApiError(403);
    if (record.status !== 'resolved') throw NOT_RESOLVED();

    const closed = await this.repository.closeIfResolved(requestId, {
      changedBy: { userId: user.userId, name: user.name },
      note,
      changedAt: now,
    });
    if (!closed) throw NOT_RESOLVED(); // someone changed it between the check and the write

    await this.writeLog(user.userId, record.requestNumber);

    return {
      request: toEmployeeView(closed.request),
      historyItem: toHistoryItem(
        closed.historyRow,
        user,
        record.departmentName,
      ),
    };
  }

  // The request is already closed here, so a failing log must not turn a success into
  // an error for the employee — it is reported to the server log instead.
  private async writeLog(userId: string, requestNumber: string): Promise<void> {
    try {
      await this.systemLog.record({
        userId,
        action: ACTION_REQUEST_CLOSED,
        details: `${requestNumber}: resolved → closed`,
      });
    } catch (error) {
      this.logger.error(
        `system_logs write failed for ${requestNumber}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

function parseNote(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'الملاحظة يجب أن تكون نصًا');
  }
  const note = raw.trim();
  return note === '' ? null : note;
}
