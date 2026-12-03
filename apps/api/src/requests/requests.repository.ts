import type {
  RequestRecord,
  RequestStatus,
  StatusHistoryRecord,
} from './request.types';

/**
 * What T-203 needs from the data layer (tables `requests`, `request_status_history`
 * and `supporting_documents` in docs/database.md).
 *
 * TODO(T-001): replace the in-memory implementation with the real PostgreSQL one
 * when T-001 (database and migrations) is merged. Keep this contract.
 */
export interface RequestsRepository {
  /** Requests of one employee, newest first (index `(employee_id, created_at)`). */
  findByEmployee(
    employeeId: string,
    options: { status?: RequestStatus; page: number; pageSize: number },
  ): Promise<{ items: RequestRecord[]; total: number }>;

  findById(requestId: string): Promise<RequestRecord | null>;

  /** Status history of one request, oldest first. */
  findHistory(requestId: string): Promise<StatusHistoryRecord[]>;
}

export const REQUESTS_REPOSITORY = Symbol('REQUESTS_REPOSITORY');
