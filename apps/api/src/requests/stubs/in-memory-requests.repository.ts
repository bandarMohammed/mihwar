import type { RequestsRepository } from '../requests.repository';
import type {
  RequestRecord,
  RequestStatus,
  StatusHistoryRecord,
} from '../request.types';

/**
 * Temporary data layer for T-203.
 * TODO(T-001): replace with the PostgreSQL repository (tables `requests`,
 * `request_status_history`, `supporting_documents`) when T-001 is merged.
 */
export class InMemoryRequestsRepository implements RequestsRepository {
  constructor(
    private readonly requests: RequestRecord[],
    private readonly history: Record<string, StatusHistoryRecord[]> = {},
  ) {}

  findByEmployee(
    employeeId: string,
    options: { status?: RequestStatus; page: number; pageSize: number },
  ): Promise<{ items: RequestRecord[]; total: number }> {
    const mine = this.requests
      .filter(
        (r) =>
          r.employeeId === employeeId &&
          (options.status === undefined || r.status === options.status),
      )
      // newest first
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (options.page - 1) * options.pageSize;
    return Promise.resolve({
      items: mine.slice(start, start + options.pageSize),
      total: mine.length,
    });
  }

  findById(requestId: string): Promise<RequestRecord | null> {
    return Promise.resolve(
      this.requests.find((r) => r.requestId === requestId) ?? null,
    );
  }

  findHistory(requestId: string): Promise<StatusHistoryRecord[]> {
    const rows = [...(this.history[requestId] ?? [])];
    // oldest first
    return Promise.resolve(
      rows.sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime()),
    );
  }
}
