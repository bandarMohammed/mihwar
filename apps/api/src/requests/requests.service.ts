import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from './api-error';
import {
  REQUEST_STATUSES,
  type AuthenticatedUser,
  type EmployeeRequestListItem,
  type EmployeeRequestView,
  type Page,
  type RequestHistoryItem,
  type RequestRecord,
  type RequestStatus,
  type StatusHistoryRecord,
} from './request.types';
import {
  REQUESTS_REPOSITORY,
  type RequestsRepository,
} from './requests.repository';

export interface ListMyRequestsQuery {
  page?: string;
  pageSize?: string;
  status?: string;
}

const DEFAULT_PAGE_SIZE = 20; // docs/api.md §5.0 (proposed)
const MAX_PAGE_SIZE = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Same answer for "not found" and "not yours", so ids cannot be guessed
// (AC-214 · PND-10 · Q-4209 — proposed: always 404).
const NOT_FOUND = () =>
  new ApiError(
    404,
    'REQUEST_NOT_FOUND',
    'الطلب غير موجود أو لا تملك صلاحية عرضه',
  );

@Injectable()
export class RequestsService {
  constructor(
    @Inject(REQUESTS_REPOSITORY)
    private readonly repository: RequestsRepository,
  ) {}

  /** `listMyRequests` — GET /requests/mine (AC-213). */
  async listMyRequests(
    user: AuthenticatedUser,
    query: ListMyRequestsQuery,
  ): Promise<Page<EmployeeRequestListItem>> {
    this.assertEmployee(user);
    const page = parsePositiveInt(
      query.page,
      'page',
      1,
      Number.MAX_SAFE_INTEGER,
      1,
    );
    const pageSize = parsePositiveInt(
      query.pageSize,
      'pageSize',
      1,
      MAX_PAGE_SIZE,
      DEFAULT_PAGE_SIZE,
    );
    const status = parseStatus(query.status);

    // The employee comes from the session — there is no employeeId in the query.
    const { items, total } = await this.repository.findByEmployee(user.userId, {
      status,
      page,
      pageSize,
    });
    return { items: items.map(toListItem), total, page, pageSize };
  }

  /** `getRequest` — GET /requests/{requestId} (AC-214 · AC-215 · AC-217). */
  async getRequest(
    user: AuthenticatedUser,
    requestId: string,
  ): Promise<EmployeeRequestView> {
    const record = await this.loadOwnRequest(user, requestId);
    return toEmployeeView(record);
  }

  /** `getRequestHistory` — GET /requests/{requestId}/history (AC-216). */
  async getRequestHistory(
    user: AuthenticatedUser,
    requestId: string,
  ): Promise<{ items: RequestHistoryItem[] }> {
    const record = await this.loadOwnRequest(user, requestId); // same permission as getRequest
    const rows = await this.repository.findHistory(requestId);
    return {
      items: rows.map((h) => toHistoryItem(h, user, record.departmentName)),
    };
  }

  private async loadOwnRequest(
    user: AuthenticatedUser,
    requestId: string,
  ): Promise<RequestRecord> {
    this.assertEmployee(user);
    if (!UUID.test(requestId)) {
      throw new ApiError(400, 'INVALID_REQUEST_ID', 'معرّف الطلب غير صحيح');
    }
    const record = await this.repository.findById(requestId);
    if (!record || record.employeeId !== user.userId) throw NOT_FOUND();
    return record;
  }

  // NFR-02: checked on the server, not only hidden in the UI.
  // TODO(T-102): replace with the shared permission check (`listMyRequests`,
  // `getRequest`, `getRequestHistory` in role_permissions) when T-102 is merged.
  // TODO(T-301): the Department Manager view of `getRequest` / `getRequestHistory`
  // (own department only) belongs to T-301 — until then only the Employee is allowed.
  private assertEmployee(user: AuthenticatedUser): void {
    if (user.role !== 'employee') {
      throw new ApiError(403, 'FORBIDDEN', 'لا تملك صلاحية تنفيذ هذه العملية');
    }
  }
}

function parsePositiveInt(
  raw: string | undefined,
  field: string,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === undefined || raw === '') return fallback;
  if (!/^\d+$/.test(raw)) throw invalid(field);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw invalid(field);
  return value;
}

function parseStatus(raw: string | undefined): RequestStatus | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (!(REQUEST_STATUSES as readonly string[]).includes(raw))
    throw invalid('status');
  return raw as RequestStatus;
}

function invalid(field: string): ApiError {
  return new ApiError(400, 'INVALID_FIELD', `قيمة الحقل غير صحيحة: ${field}`);
}

// ---- Employee views: copy only the allowed fields (a whitelist, never a blacklist),
// so priority, assignee, employee and aiDecision can never leak (Q-1203 · AC-215). ----

function toListItem(r: RequestRecord): EmployeeRequestListItem {
  return {
    requestId: r.requestId,
    requestNumber: r.requestNumber,
    requestType: r.requestType,
    category: r.category,
    status: r.status,
    departmentName: r.departmentName,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function toEmployeeView(r: RequestRecord): EmployeeRequestView {
  return {
    ...toListItem(r),
    description: r.description,
    documents: r.documents.map((d) => ({
      documentId: d.documentId,
      fileName: d.fileName,
      uploadedAt: d.uploadedAt.toISOString(),
    })),
  };
}

// `changedBy` for the Employee (coordinator decision, 2026-12-03): the name of the
// handling department, never the person who handles the request, so AC-215 (no
// handler shown) and AC-216 (changedBy or «النظام») both hold. The employee's own
// change (for example closing the request) shows the employee's own name.
const SYSTEM_NAME_AR = 'النظام';

export function toHistoryItem(
  h: StatusHistoryRecord,
  viewer: AuthenticatedUser,
  departmentName: string,
): RequestHistoryItem {
  let changedBy = SYSTEM_NAME_AR;
  if (h.changedBy) {
    changedBy =
      h.changedBy.userId === viewer.userId ? h.changedBy.name : departmentName;
  }
  return {
    oldStatus: h.oldStatus,
    newStatus: h.newStatus,
    changedAt: h.changedAt.toISOString(),
    changedBy,
    note: h.note,
  };
}
