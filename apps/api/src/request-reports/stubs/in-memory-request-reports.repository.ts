import type {
  RequestRecord,
  RequestStatus,
} from '../../requests/request.types';
import type { RequestReportsRepository } from '../request-reports.repository';

/**
 * Temporary data layer for T-204 (counts the same in-memory requests T-203 reads).
 * TODO(T-001): replace with the PostgreSQL repository when T-001 is merged.
 */
export class InMemoryRequestReportsRepository implements RequestReportsRepository {
  constructor(private readonly requests: RequestRecord[]) {}

  countByStatus(filter: {
    employeeId?: string;
    from?: Date;
    to?: Date;
  }): Promise<Partial<Record<RequestStatus, number>>> {
    const counts: Partial<Record<RequestStatus, number>> = {};
    for (const r of this.requests) {
      if (filter.employeeId && r.employeeId !== filter.employeeId) continue;
      if (filter.from && r.createdAt < filter.from) continue;
      if (filter.to && r.createdAt > filter.to) continue;
      counts[r.status] = (counts[r.status] ?? 0) + 1;
    }
    return Promise.resolve(counts);
  }
}
