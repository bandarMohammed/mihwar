import type {
  RequestRecord,
  StatusHistoryRecord,
} from '../requests/request.types';

export interface CloseEntry {
  /** null = the system closed it (automatic close) */
  changedBy: { userId: string; name: string } | null;
  note: string | null;
  changedAt: Date;
}

/**
 * What T-205 needs from the data layer (tables `requests` and `request_status_history`
 * in docs/database.md).
 *
 * TODO(T-001): replace the in-memory implementation with the PostgreSQL one when T-001
 * is merged. Keep this contract.
 */
export interface RequestClosingRepository {
  findById(requestId: string): Promise<RequestRecord | null>;

  /**
   * Moves ONE request from `resolved` to `closed` and adds its history row, in ONE
   * transaction (NFR-08, NFR-12). Returns null when the request is no longer
   * `resolved` (someone changed it first) — nothing is written in that case.
   */
  closeIfResolved(
    requestId: string,
    entry: CloseEntry,
  ): Promise<{
    request: RequestRecord;
    historyRow: StatusHistoryRecord;
  } | null>;

  /** Every request that is `resolved` now, with the time of the history row that made it `resolved`. */
  findResolved(): Promise<{ request: RequestRecord; resolvedAt: Date }[]>;
}

export const REQUEST_CLOSING_REPOSITORY = Symbol('REQUEST_CLOSING_REPOSITORY');
