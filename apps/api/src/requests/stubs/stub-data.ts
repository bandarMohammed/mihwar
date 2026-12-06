import type {
  AuthenticatedUser,
  RequestRecord,
  StatusHistoryRecord,
} from '../request.types';

// Temporary development data for T-203. Not real users and not a real database.
// TODO(T-001): remove when the database and seed data (T-082) are merged.
// TODO(T-101): remove the stub users when real sign-in and sessions are merged.

export const STUB_USERS: AuthenticatedUser[] = [
  {
    userId: '00000000-0000-4000-8000-0000000000a1',
    name: 'سارة (موظفة)',
    role: 'employee',
    departmentId: '00000000-0000-4000-8000-0000000000d1',
  },
  {
    userId: '00000000-0000-4000-8000-0000000000a2',
    name: 'عمر (موظف)',
    role: 'employee',
    departmentId: '00000000-0000-4000-8000-0000000000d1',
  },
  {
    userId: '00000000-0000-4000-8000-0000000000b1',
    name: 'خالد (مدير قسم)',
    role: 'department_manager',
    departmentId: '00000000-0000-4000-8000-0000000000d2',
  },
  // Added by T-204 for the Top Management summary of the status report.
  {
    userId: '00000000-0000-4000-8000-0000000000c1',
    name: 'نورة (الإدارة العليا)',
    role: 'top_management',
    departmentId: null,
  },
];

const SARA = STUB_USERS[0];
const OMAR = STUB_USERS[1];
const KHALID = STUB_USERS[2];

function request(n: number, overrides: Partial<RequestRecord>): RequestRecord {
  const id = `00000000-0000-4000-8000-00000000010${n}`;
  return {
    requestId: id,
    requestNumber: `REQ-2026-0000${n}`,
    requestType: 'request',
    category: 'leave',
    status: 'new',
    description: 'طلب تجريبي',
    departmentName: 'الموارد البشرية',
    employeeId: SARA.userId,
    createdAt: new Date(`2026-11-2${n}T08:00:00Z`),
    updatedAt: new Date(`2026-11-2${n}T08:00:00Z`),
    documents: [],
    priority: 'medium',
    assignee: null,
    aiDecision: null,
    ...overrides,
  };
}

export const STUB_REQUESTS: RequestRecord[] = [
  request(1, {
    status: 'closed',
    description: 'طلب إجازة سنوية',
    updatedAt: new Date('2026-11-25T10:00:00Z'),
  }),
  request(2, {
    status: 'in_progress',
    category: 'devices_software',
    departmentName: 'تقنية المعلومات',
    description: 'الحاسوب بطيء جدًا ويحتاج فحص',
    priority: 'high',
    assignee: { userId: KHALID.userId, name: KHALID.name },
    aiDecision: {
      decision: 'auto',
      summaryAr: 'مشكلة جهاز',
      reasonAr: 'ثقة عالية',
      flags: [],
    },
    documents: [
      {
        documentId: '00000000-0000-4000-8000-0000000002f1',
        fileName: 'screenshot.png',
        uploadedAt: new Date('2026-11-22T08:05:00Z'),
      },
    ],
  }),
  request(3, {
    status: 'new',
    category: 'payroll',
    departmentName: 'الشؤون المالية',
    description: 'استفسار عن بدل النقل',
  }),
  request(4, {
    employeeId: OMAR.userId,
    description: 'طلب موظف آخر — لا يجب أن تراه سارة',
  }),
];

export const STUB_HISTORY: Record<string, StatusHistoryRecord[]> = {
  [STUB_REQUESTS[0].requestId]: [
    {
      oldStatus: null,
      newStatus: 'new',
      changedAt: new Date('2026-11-21T08:00:00Z'),
      changedBy: null,
      note: null,
    },
    {
      oldStatus: 'new',
      newStatus: 'in_progress',
      changedAt: new Date('2026-11-22T09:00:00Z'),
      changedBy: { userId: KHALID.userId, name: KHALID.name },
      note: null,
    },
    {
      oldStatus: 'in_progress',
      newStatus: 'resolved',
      changedAt: new Date('2026-11-23T09:00:00Z'),
      changedBy: { userId: KHALID.userId, name: KHALID.name },
      note: null,
    },
    {
      oldStatus: 'resolved',
      newStatus: 'closed',
      changedAt: new Date('2026-11-25T10:00:00Z'),
      changedBy: { userId: SARA.userId, name: SARA.name },
      note: null,
    },
  ],
  [STUB_REQUESTS[1].requestId]: [
    {
      oldStatus: null,
      newStatus: 'new',
      changedAt: new Date('2026-11-22T08:00:00Z'),
      changedBy: null,
      note: null,
    },
    {
      oldStatus: 'new',
      newStatus: 'in_progress',
      changedAt: new Date('2026-11-22T11:00:00Z'),
      changedBy: { userId: KHALID.userId, name: KHALID.name },
      note: null,
    },
  ],
  [STUB_REQUESTS[2].requestId]: [
    {
      oldStatus: null,
      newStatus: 'new',
      changedAt: new Date('2026-11-23T08:00:00Z'),
      changedBy: null,
      note: null,
    },
  ],
  [STUB_REQUESTS[3].requestId]: [
    {
      oldStatus: null,
      newStatus: 'new',
      changedAt: new Date('2026-11-24T08:00:00Z'),
      changedBy: null,
      note: null,
    },
  ],
};
