import { ApiError } from './api-error';
import type {
  AuthenticatedUser,
  RequestRecord,
  StatusHistoryRecord,
} from './request.types';
import { RequestsService } from './requests.service';
import { InMemoryRequestsRepository } from './stubs/in-memory-requests.repository';

const SARA: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-0000000000a1',
  name: 'سارة',
  role: 'employee',
  departmentId: null,
};
const OMAR: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-0000000000a2',
  name: 'عمر',
  role: 'employee',
  departmentId: null,
};
const MANAGER: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-0000000000b1',
  name: 'خالد',
  role: 'department_manager',
  departmentId: null,
};

function req(n: number, overrides: Partial<RequestRecord> = {}): RequestRecord {
  return {
    requestId: `00000000-0000-4000-8000-00000000010${n}`,
    requestNumber: `REQ-2026-0000${n}`,
    requestType: 'request',
    category: 'leave',
    status: 'new',
    description: `وصف ${n}`,
    departmentName: 'الموارد البشرية',
    employeeId: SARA.userId,
    createdAt: new Date(`2026-11-0${n}T08:00:00Z`),
    updatedAt: new Date(`2026-11-0${n}T08:00:00Z`),
    documents: [],
    priority: 'urgent',
    assignee: { userId: MANAGER.userId, name: MANAGER.name },
    aiDecision: {
      decision: 'auto',
      summaryAr: 'ملخص سري',
      reasonAr: 'سبب سري',
      flags: ['urgent'],
    },
    ...overrides,
  };
}

function hist(
  oldStatus: StatusHistoryRecord['oldStatus'],
  newStatus: StatusHistoryRecord['newStatus'],
  day: number,
  by: AuthenticatedUser | null,
): StatusHistoryRecord {
  return {
    oldStatus,
    newStatus,
    changedAt: new Date(`2026-11-${String(day).padStart(2, '0')}T09:00:00Z`),
    changedBy: by ? { userId: by.userId, name: by.name } : null,
    note: null,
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

describe('RequestsService (T-203)', () => {
  const r1 = req(1);
  const r2 = req(2, { status: 'in_progress' });
  const r3 = req(3, {
    status: 'closed',
    documents: [
      {
        documentId: '00000000-0000-4000-8000-0000000003f1',
        fileName: 'proof.pdf',
        uploadedAt: new Date('2026-11-03T08:30:00Z'),
      },
    ],
  });
  const others = req(4, { employeeId: OMAR.userId, description: 'خاص بعمر' });

  // History is given out of order on purpose, to prove the oldest-first rule.
  const history = {
    [r3.requestId]: [
      hist('in_progress', 'resolved', 6, MANAGER),
      hist(null, 'new', 3, null),
      hist('resolved', 'closed', 8, SARA),
      hist('new', 'in_progress', 4, MANAGER),
    ],
    [others.requestId]: [hist(null, 'new', 4, null)],
  };

  let service: RequestsService;
  beforeEach(() => {
    service = new RequestsService(
      new InMemoryRequestsRepository([r1, r2, r3, others], history),
    );
  });

  describe('listMyRequests', () => {
    it('T-203 AC-213: returns only the signed-in employee requests, newest first', async () => {
      const page = await service.listMyRequests(SARA, {});
      expect(page.items.map((i) => i.requestId)).toEqual([
        r3.requestId,
        r2.requestId,
        r1.requestId,
      ]);
      expect(page.total).toBe(3);
      expect(page.page).toBe(1);
      expect(page.pageSize).toBe(20);
    });

    it('T-203 AC-213: another employee sees only his own request (the user comes from the session)', async () => {
      const page = await service.listMyRequests(OMAR, {});
      expect(page.items.map((i) => i.requestId)).toEqual([others.requestId]);
    });

    it('T-203 AC-213: filters by a known status', async () => {
      const page = await service.listMyRequests(SARA, { status: 'closed' });
      expect(page.items.map((i) => i.requestId)).toEqual([r3.requestId]);
      expect(page.total).toBe(1);
    });

    it('T-203 AC-213: an unknown status answers 400', async () => {
      const error = await failure(
        service.listMyRequests(SARA, { status: 'done' }),
      );
      expect(error.getStatus()).toBe(400);
    });

    it('T-203 AC-213: page and pageSize are validated and applied', async () => {
      const second = await service.listMyRequests(SARA, {
        page: '2',
        pageSize: '2',
      });
      expect(second.items.map((i) => i.requestId)).toEqual([r1.requestId]);
      expect(second.total).toBe(3);

      for (const bad of [
        { page: '0' },
        { page: 'abc' },
        { pageSize: '0' },
        { pageSize: '101' },
        { pageSize: '-5' },
      ]) {
        const error = await failure(service.listMyRequests(SARA, bad));
        expect(error.getStatus()).toBe(400);
      }
    });

    it('T-203 AC-213: an employee with no requests gets 200 with an empty list', async () => {
      const nobody = {
        ...SARA,
        userId: '00000000-0000-4000-8000-0000000000a9',
      };
      const page = await service.listMyRequests(nobody, {});
      expect(page.items).toEqual([]);
      expect(page.total).toBe(0);
    });

    it('T-203 AC-213: only the Employee role may call it (server-side check)', async () => {
      const error = await failure(service.listMyRequests(MANAGER, {}));
      expect(error.getStatus()).toBe(403);
    });
  });

  describe('getRequest', () => {
    it('T-203 AC-214: the owner sees the request data with documents[]', async () => {
      const view = await service.getRequest(SARA, r3.requestId);
      expect(view).toEqual({
        requestId: r3.requestId,
        requestNumber: 'REQ-2026-00003',
        requestType: 'request',
        category: 'leave',
        status: 'closed',
        departmentName: 'الموارد البشرية',
        description: 'وصف 3',
        createdAt: '2026-11-03T08:00:00.000Z',
        updatedAt: '2026-11-03T08:00:00.000Z',
        documents: [
          {
            documentId: '00000000-0000-4000-8000-0000000003f1',
            fileName: 'proof.pdf',
            uploadedAt: '2026-11-03T08:30:00.000Z',
          },
        ],
      });
    });

    it('T-203 AC-214: a request without attachments returns an empty documents[]', async () => {
      const view = await service.getRequest(SARA, r1.requestId);
      expect(view.documents).toEqual([]);
    });

    it('T-203 AC-214: another employee request returns no field (same answer as a missing one)', async () => {
      const notYours = await failure(
        service.getRequest(SARA, others.requestId),
      );
      const missing = await failure(
        service.getRequest(SARA, '00000000-0000-4000-8000-0000000009ff'),
      );
      expect(notYours.getStatus()).toBe(404);
      expect(notYours.getResponse()).toEqual(missing.getResponse());
      expect(JSON.stringify(notYours.getResponse())).not.toContain('خاص بعمر');
    });

    it('T-203 AC-214: a malformed id answers 400', async () => {
      const error = await failure(service.getRequest(SARA, 'not-a-uuid'));
      expect(error.getStatus()).toBe(400);
    });

    it('T-203 AC-214: only the Employee role may call it (server-side check)', async () => {
      const error = await failure(service.getRequest(MANAGER, r1.requestId));
      expect(error.getStatus()).toBe(403);
    });

    it('T-203 AC-215: the employee never sees priority, assignee, employee or aiDecision', async () => {
      const list = await service.listMyRequests(SARA, {});
      const detail = await service.getRequest(SARA, r1.requestId);
      const history = await service.getRequestHistory(SARA, r3.requestId);
      for (const output of [list, detail, history]) {
        const text = JSON.stringify(output);
        for (const hidden of [
          'priority',
          'assignee',
          'aiDecision',
          'employeeId',
          'urgent',
          'ملخص سري',
          'سبب سري',
        ]) {
          expect(text).not.toContain(hidden);
        }
      }
      expect(Object.keys(detail).sort()).toEqual(
        [
          'category',
          'createdAt',
          'departmentName',
          'description',
          'documents',
          'requestId',
          'requestNumber',
          'requestType',
          'status',
          'updatedAt',
        ].sort(),
      );
    });
  });

  describe('getRequestHistory', () => {
    it('T-203 AC-216: first row at creation, one row per status change, oldest first', async () => {
      const { items } = await service.getRequestHistory(SARA, r3.requestId);
      expect(items.map((i) => [i.oldStatus, i.newStatus])).toEqual([
        [null, 'new'],
        ['new', 'in_progress'],
        ['in_progress', 'resolved'],
        ['resolved', 'closed'],
      ]);
      expect(items.map((i) => i.changedAt)).toEqual([
        '2026-11-03T09:00:00.000Z',
        '2026-11-04T09:00:00.000Z',
        '2026-11-06T09:00:00.000Z',
        '2026-11-08T09:00:00.000Z',
      ]);
    });

    it("T-203 AC-216: changedBy is the department name, the employee's own name for their own change, or «النظام»", async () => {
      const { items } = await service.getRequestHistory(SARA, r3.requestId);
      expect(items.map((i) => i.changedBy)).toEqual([
        'النظام',
        'الموارد البشرية',
        'الموارد البشرية',
        'سارة',
      ]);
      expect(items[0].note).toBeNull();
    });

    it('T-203 AC-215: the history never shows the name of the person who handles the request', async () => {
      const { items } = await service.getRequestHistory(SARA, r3.requestId);
      expect(JSON.stringify(items)).not.toContain('خالد');
    });

    it('T-203 AC-216: same permission as getRequest — another employee request is not readable', async () => {
      const error = await failure(
        service.getRequestHistory(SARA, others.requestId),
      );
      expect(error.getStatus()).toBe(404);
      const managerError = await failure(
        service.getRequestHistory(MANAGER, r3.requestId),
      );
      expect(managerError.getStatus()).toBe(403);
    });

    it('T-203 AC-216: a request with no history rows returns an empty list', async () => {
      const { items } = await service.getRequestHistory(SARA, r1.requestId);
      expect(items).toEqual([]);
    });
  });

  describe('closed requests', () => {
    it('T-203 AC-217: a closed request stays complete and readable (no delete operation exists)', async () => {
      const view = await service.getRequest(SARA, r3.requestId);
      expect(view.status).toBe('closed');
      expect(view.description).toBe('وصف 3');
      expect(view.documents).toHaveLength(1);

      const list = await service.listMyRequests(SARA, { status: 'closed' });
      expect(list.items).toHaveLength(1);

      const { items } = await service.getRequestHistory(SARA, r3.requestId);
      expect(items).toHaveLength(4);

      // The service has read operations only — nothing that deletes or changes a request.
      const names = Object.getOwnPropertyNames(RequestsService.prototype);
      expect(
        names.filter((n) => /delete|remove|update|close/i.test(n)),
      ).toEqual([]);
    });
  });
});
