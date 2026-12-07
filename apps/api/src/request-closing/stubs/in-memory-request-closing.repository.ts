import type {
  RequestRecord,
  StatusHistoryRecord,
} from '../../requests/request.types';
import type {
  CloseEntry,
  RequestClosingRepository,
} from '../request-closing.repository';

/**
 * Temporary data layer for T-205 (keeps everything in memory).
 * TODO(T-001): replace with the PostgreSQL repository (one transaction for the
 * `requests` update + the `request_status_history` row) when T-001 is merged.
 */
export class InMemoryRequestClosingRepository implements RequestClosingRepository {
  constructor(
    private readonly requests: RequestRecord[],
    private readonly history: Record<string, StatusHistoryRecord[]> = {},
  ) {}

  findById(requestId: string): Promise<RequestRecord | null> {
    const found = this.requests.find((r) => r.requestId === requestId);
    return Promise.resolve(found ? { ...found } : null);
  }

  closeIfResolved(
    requestId: string,
    entry: CloseEntry,
  ): Promise<{
    request: RequestRecord;
    historyRow: StatusHistoryRecord;
  } | null> {
    const record = this.requests.find((r) => r.requestId === requestId);
    if (!record || record.status !== 'resolved') return Promise.resolve(null);

    // "One transaction": both changes happen together, or neither.
    const historyRow: StatusHistoryRecord = {
      oldStatus: 'resolved',
      newStatus: 'closed',
      changedAt: entry.changedAt,
      changedBy: entry.changedBy,
      note: entry.note,
    };
    record.status = 'closed';
    record.updatedAt = entry.changedAt;
    (this.history[requestId] ??= []).push(historyRow);
    return Promise.resolve({ request: { ...record }, historyRow });
  }

  findResolved(): Promise<{ request: RequestRecord; resolvedAt: Date }[]> {
    return Promise.resolve(
      this.requests
        .filter((r) => r.status === 'resolved')
        .map((request) => {
          const rows = (this.history[request.requestId] ?? []).filter(
            (h) => h.newStatus === 'resolved',
          );
          const last = rows.length
            ? Math.max(...rows.map((h) => h.changedAt.getTime()))
            : request.updatedAt.getTime();
          return { request: { ...request }, resolvedAt: new Date(last) };
        }),
    );
  }
}
