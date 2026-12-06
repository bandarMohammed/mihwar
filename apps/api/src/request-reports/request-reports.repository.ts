import type { RequestStatus } from '../requests/request.types';

/**
 * What T-204 needs from the data layer: a COUNT of requests per status
 * (table `requests`, no extra column — docs/api.md `getRequestStatusReport`).
 * Only numbers leave the repository, never request text.
 *
 * TODO(T-001): replace the in-memory implementation with a PostgreSQL
 * `SELECT status, count(*) … GROUP BY status` when T-001 is merged.
 */
export interface RequestReportsRepository {
  /**
   * `employeeId` set → only that employee's requests; unset → every department.
   * `from` / `to` filter on `created_at` (both ends included).
   * Statuses with no request may be missing from the result.
   */
  countByStatus(filter: {
    employeeId?: string;
    from?: Date;
    to?: Date;
  }): Promise<Partial<Record<RequestStatus, number>>>;
}

export const REQUEST_REPORTS_REPOSITORY = Symbol('REQUEST_REPORTS_REPOSITORY');
