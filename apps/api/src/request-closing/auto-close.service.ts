import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AUTO_CLOSE_SETTINGS,
  type AutoCloseSettings,
} from './auto-close-settings';
import {
  REQUEST_CLOSING_REPOSITORY,
  type RequestClosingRepository,
} from './request-closing.repository';
import {
  ACTION_REQUEST_AUTO_CLOSED,
  SYSTEM_LOG_WRITER,
  type SystemLogWriter,
} from './system-log-writer';
import { workingDaysElapsed } from './working-days';

export interface AutoCloseResult {
  closed: string[]; // request ids closed by this run
  failed: string[]; // request ids that raised an error (the run goes on)
}

/** The daily background job of T-205 (FR-15 · AC-236). */
@Injectable()
export class AutoCloseService {
  private readonly logger = new Logger(AutoCloseService.name);

  constructor(
    @Inject(REQUEST_CLOSING_REPOSITORY)
    private readonly repository: RequestClosingRepository,
    @Inject(AUTO_CLOSE_SETTINGS) private readonly settings: AutoCloseSettings,
    @Inject(SYSTEM_LOG_WRITER) private readonly systemLog: SystemLogWriter,
  ) {}

  /**
   * Closes every request that stayed `resolved` for MORE than `auto_close_days`
   * working days. The history row is written by the system (`changedBy` = null → «النظام»).
   */
  async closeStaleResolvedRequests(
    now: Date = new Date(),
  ): Promise<AutoCloseResult> {
    const result: AutoCloseResult = { closed: [], failed: [] };

    const days = await this.settings.getAutoCloseDays();
    // A wrong setting must never close requests by mistake.
    if (!Number.isInteger(days) || days < 1) {
      this.logger.error(
        `auto_close_days is not a positive whole number: ${days}`,
      );
      return result;
    }

    for (const {
      request,
      resolvedAt,
    } of await this.repository.findResolved()) {
      if (workingDaysElapsed(resolvedAt, now) <= days) continue;
      try {
        const closed = await this.repository.closeIfResolved(
          request.requestId,
          {
            changedBy: null,
            note: null,
            changedAt: now,
          },
        );
        if (!closed) continue; // the employee closed it first
        result.closed.push(request.requestId);
        await this.systemLog.record({
          userId: null,
          action: ACTION_REQUEST_AUTO_CLOSED,
          details: `${request.requestNumber}: resolved → closed (auto_close_days=${days})`,
        });
      } catch (error) {
        // One bad request must not stop the others (NFR-13).
        result.failed.push(request.requestId);
        this.logger.error(
          `auto close failed for ${request.requestNumber}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return result;
  }
}
