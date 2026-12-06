import { ApiError } from '../common/api-error';
import {
  REQUEST_STATUSES,
  type AuthenticatedUser,
  type RequestRecord,
  type RequestStatus,
} from '../requests/request.types';
import { RequestReportsService } from './request-reports.service';
import { InMemoryRequestReportsRepository } from './stubs/in-memory-request-reports.repository';

const user = (
  id: string,
  role: AuthenticatedUser['role'],
): AuthenticatedUser => ({
  userId: `00000000-0000-4000-8000-0000000000${id}`,
  name: `user-${id}`,
  role,
  departmentId: null,
});
const SARA = user('a1', 'employee');
const OMAR = user('a2', 'employee');
const NORA = user('c1', 'top_management');
const KHALID = user('b1', 'department_manager');
const ADMIN = user('e1', 'system_administrator');

let counter = 0;
function req(
  owner: AuthenticatedUser,
  status: RequestStatus,
  createdAt: string,
  departmentName = 'الموارد البشرية',
): RequestRecord {
  counter += 1;
  return {
    requestId: `00000000-0000-4000-8000-00000000${String(counter).padStart(4, '0')}`,
    requestNumber: `REQ-${counter}`,
    requestType: 'request',
    category: 'leave',
    status,
    description: `نص سري رقم ${counter}`,
    departmentName,
    employeeId: owner.userId,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
    documents: [],
    priority: 'urgent',
    assignee: null,
    aiDecision: null,
  };
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('expected the call to fail');
}

function countOf(
  report: { byStatus: { status: string; count: number }[] },
  status: string,
): number {
  return report.byStatus.find((s) => s.status === status)?.count ?? -1;
}

describe('RequestReportsService (T-204)', () => {
  // Sara: new×2, in_progress×1, closed×1 · Omar (another department): resolved×2, new×1
  const records = [
    req(SARA, 'new', '2026-11-01T08:00:00Z'),
    req(SARA, 'new', '2026-11-05T08:00:00Z'),
    req(SARA, 'in_progress', '2026-11-10T08:00:00Z'),
    req(SARA, 'closed', '2026-11-20T08:00:00Z'),
    req(OMAR, 'resolved', '2026-11-02T08:00:00Z', 'تقنية المعلومات'),
    req(OMAR, 'resolved', '2026-11-12T08:00:00Z', 'تقنية المعلومات'),
    req(OMAR, 'new', '2026-11-22T08:00:00Z', 'تقنية المعلومات'),
  ];
  let service: RequestReportsService;
  beforeEach(() => {
    service = new RequestReportsService(
      new InMemoryRequestReportsRepository(records),
    );
  });

  it('T-204 AC-219: the employee sees the counts of own requests only', async () => {
    const report = await service.getRequestStatusReport(SARA, {});
    expect(countOf(report, 'new')).toBe(2);
    expect(countOf(report, 'in_progress')).toBe(1);
    expect(countOf(report, 'closed')).toBe(1);
    expect(countOf(report, 'resolved')).toBe(0); // Omar's requests are not counted
    expect(report.total).toBe(4);
  });

  it('T-204 AC-219: the counts match the requests table, status by status', async () => {
    for (const who of [SARA, OMAR]) {
      const report = await service.getRequestStatusReport(who, {});
      for (const status of REQUEST_STATUSES) {
        const expected = records.filter(
          (r) => r.employeeId === who.userId && r.status === status,
        ).length;
        expect(countOf(report, status)).toBe(expected);
      }
    }
  });

  it('T-204 AC-219: Top Management sees the counts of all departments', async () => {
    const report = await service.getRequestStatusReport(NORA, {});
    expect(countOf(report, 'new')).toBe(3);
    expect(countOf(report, 'in_progress')).toBe(1);
    expect(countOf(report, 'resolved')).toBe(2);
    expect(countOf(report, 'closed')).toBe(1);
    expect(report.total).toBe(7);
  });

  it('T-204 AC-219: the answer has counts only — no request text, id, owner or department', async () => {
    for (const who of [SARA, NORA]) {
      const report = await service.getRequestStatusReport(who, {});
      expect(Object.keys(report).sort()).toEqual(['byStatus', 'total']);
      for (const entry of report.byStatus) {
        expect(Object.keys(entry).sort()).toEqual(['count', 'status']);
      }
      const text = JSON.stringify(report);
      for (const secret of ['نص سري', 'REQ-', 'requestId', 'تقنية المعلومات']) {
        expect(text).not.toContain(secret);
      }
    }
  });

  it('T-204 AC-219: every status is listed in the glossary order, with 0 when empty', async () => {
    const nobody = user('f9', 'employee');
    const report = await service.getRequestStatusReport(nobody, {});
    expect(report.byStatus.map((s) => s.status)).toEqual([
      'new',
      'under_review',
      'in_progress',
      'resolved',
      'closed',
    ]);
    expect(report.byStatus.map((s) => s.count)).toEqual([0, 0, 0, 0, 0]);
    expect(report.total).toBe(0);
  });

  it('T-204 AC-219: from and to filter on the creation date', async () => {
    const report = await service.getRequestStatusReport(SARA, {
      from: '2026-11-05T00:00:00Z',
      to: '2026-11-15T00:00:00Z',
    });
    expect(countOf(report, 'new')).toBe(1);
    expect(countOf(report, 'in_progress')).toBe(1);
    expect(countOf(report, 'closed')).toBe(0);
    expect(report.total).toBe(2);

    const onlyFrom = await service.getRequestStatusReport(NORA, {
      from: '2026-11-15',
    });
    expect(onlyFrom.total).toBe(2);
  });

  it('T-204 AC-219: from after to, or a bad date, answers 400', async () => {
    const reversed = await failure(
      service.getRequestStatusReport(SARA, {
        from: '2026-12-01',
        to: '2026-11-01',
      }),
    );
    expect(reversed.status).toBe(400);
    const bad = await failure(
      service.getRequestStatusReport(SARA, { from: 'yesterday' }),
    );
    expect(bad.status).toBe(400);
    expect(bad.messageAr).toBeDefined();
  });

  it('T-204 AC-219: only the Employee and Top Management may call it (server-side check)', async () => {
    for (const who of [KHALID, ADMIN]) {
      const error = await failure(service.getRequestStatusReport(who, {}));
      expect(error.status).toBe(403);
    }
  });
});
