// Names and values come from docs/glossary.md only (✅ Q-02, ADR-1201).

export const REQUEST_STATUSES = [
  'new',
  'under_review',
  'in_progress',
  'resolved',
  'closed',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RequestType = 'request' | 'complaint';

export type RoleName =
  'employee' | 'department_manager' | 'top_management' | 'system_administrator';

/** The signed-in user, taken from the session (never from the request body or query). */
export interface AuthenticatedUser {
  userId: string;
  name: string;
  role: RoleName;
  departmentId: string | null;
}

// ---- What the repository returns (the full row, before any role view) ----

export interface DocumentRecord {
  documentId: string;
  fileName: string;
  uploadedAt: Date;
}

export interface RequestRecord {
  requestId: string;
  requestNumber: string;
  requestType: RequestType;
  category: string;
  status: RequestStatus;
  description: string;
  departmentName: string;
  employeeId: string;
  createdAt: Date;
  updatedAt: Date;
  documents: DocumentRecord[];
  // Fields the Employee must never see (Q-1203 · AC-215). The repository may
  // return them (the Department Manager view needs them, T-301); the Employee
  // view below does not copy them.
  priority: string;
  assignee: { userId: string; name: string } | null;
  aiDecision: {
    decision: string;
    summaryAr: string;
    reasonAr: string;
    flags: string[];
  } | null;
}

export interface StatusHistoryRecord {
  oldStatus: RequestStatus | null; // null on the first row (creation)
  newStatus: RequestStatus;
  changedAt: Date;
  changedBy: { userId: string; name: string } | null; // null = the system
  note: string | null;
}

// ---- What the API returns to the Employee (docs/api.md §5.1) ----

export interface EmployeeRequestListItem {
  requestId: string;
  requestNumber: string;
  requestType: RequestType;
  category: string;
  status: RequestStatus;
  departmentName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeRequestView extends EmployeeRequestListItem {
  description: string;
  documents: { documentId: string; fileName: string; uploadedAt: string }[];
}

export interface RequestHistoryItem {
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  changedAt: string;
  changedBy: string; // the department's name, the employee's own name for their own change, or «النظام»
  note: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
