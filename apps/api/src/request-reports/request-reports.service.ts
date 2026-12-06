import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error';
import { parseDateRange } from '../common/date-range';
import {
  REQUEST_STATUSES,
  type AuthenticatedUser,
  type RequestStatus,
} from '../requests/request.types';
import {
  REQUEST_REPORTS_REPOSITORY,
  type RequestReportsRepository,
} from './request-reports.repository';

export interface StatusReportQuery {
  from?: string;
  to?: string;
}

/** Counts only — never the text of a request (AC-219 · ADR-1204). */
export interface RequestStatusReport {
  byStatus: { status: RequestStatus; count: number }[];
  total: number;
}

@Injectable()
export class RequestReportsService {
  constructor(
    @Inject(REQUEST_REPORTS_REPOSITORY)
    private readonly repository: RequestReportsRepository,
  ) {}

  /** `getRequestStatusReport` — GET /requests/status-report (FR-05 · AC-219). */
  async getRequestStatusReport(
    user: AuthenticatedUser,
    query: StatusReportQuery,
  ): Promise<RequestStatusReport> {
    const scope = this.scopeFor(user);
    const { from, to } = parseDateRange(query);

    const counts = await this.repository.countByStatus({ ...scope, from, to });

    // Every status appears (0 when there is none), always in the glossary order.
    const byStatus = REQUEST_STATUSES.map((status) => ({
      status,
      count: counts[status] ?? 0,
    }));
    return { byStatus, total: byStatus.reduce((sum, s) => sum + s.count, 0) };
  }

  // The scope comes from the session, never from the query (NFR-02):
  // the Employee sees own requests only; Top Management sees all departments (counts only).
  // TODO(T-102): replace with the shared permission check when T-102 is merged.
  private scopeFor(user: AuthenticatedUser): { employeeId?: string } {
    if (user.role === 'employee') return { employeeId: user.userId };
    if (user.role === 'top_management') return {};
    throw new ApiError(403);
  }
}
