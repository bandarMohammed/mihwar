import type {
  RequestRecord,
  StatusHistoryRecord,
} from '../../requests/request.types';

// Temporary development data for T-205 (separate from the T-203 data, so the counts and
// lists of the other operations do not change).
// TODO(T-001): remove when the database and seed data (T-082) are merged.
const SARA = '00000000-0000-4000-8000-0000000000a1';
const OMAR = '00000000-0000-4000-8000-0000000000a2';
const KHALID = {
  userId: '00000000-0000-4000-8000-0000000000b1',
  name: 'خالد (مدير قسم)',
};

function request(
  n: number,
  employeeId: string,
  status: RequestRecord['status'],
): RequestRecord {
  return {
    requestId: `00000000-0000-4000-8000-00000000050${n}`,
    requestNumber: `REQ-2026-0005${n}`,
    requestType: 'request',
    category: 'devices_software',
    status,
    description: 'طلب تجريبي لإغلاق الطلب',
    departmentName: 'تقنية المعلومات',
    employeeId,
    createdAt: new Date('2026-11-25T08:00:00Z'),
    updatedAt: new Date('2026-11-30T08:00:00Z'),
    documents: [],
    priority: 'high',
    assignee: { userId: KHALID.userId, name: KHALID.name },
    aiDecision: null,
  };
}

export const CLOSING_STUB_REQUESTS: RequestRecord[] = [
  request(1, SARA, 'resolved'),
  request(2, SARA, 'resolved'),
  request(3, OMAR, 'resolved'),
  request(4, SARA, 'in_progress'),
];

function historyUntilResolved(): StatusHistoryRecord[] {
  return [
    {
      oldStatus: null,
      newStatus: 'new',
      changedAt: new Date('2026-11-25T08:00:00Z'),
      changedBy: null,
      note: null,
    },
    {
      oldStatus: 'new',
      newStatus: 'resolved',
      changedAt: new Date('2026-11-30T08:00:00Z'),
      changedBy: KHALID,
      note: null,
    },
  ];
}

export const CLOSING_STUB_HISTORY: Record<string, StatusHistoryRecord[]> = {
  [CLOSING_STUB_REQUESTS[0].requestId]: historyUntilResolved(),
  [CLOSING_STUB_REQUESTS[1].requestId]: historyUntilResolved(),
  [CLOSING_STUB_REQUESTS[2].requestId]: historyUntilResolved(),
};
