import { ApiError } from '../common/api-error';
import type {
  AuthenticatedUser,
  RequestRecord,
  StatusHistoryRecord,
} from '../requests/request.types';
import { RequestClosingService } from './request-closing.service';
import {
  ACTION_REQUEST_CLOSED,
  type SystemLogWriter,
} from './system-log-writer';
import {
  CLOSING_STUB_HISTORY,
  CLOSING_STUB_REQUESTS,
} from './stubs/closing-stub-data';
import { InMemoryRequestClosingRepository } from './stubs/in-memory-request-closing.repository';
import { InMemorySystemLogWriter } from './stubs/in-memory-system-log.writer';

const SARA: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-0000000000a1',
  name: 'سارة',
  role: 'employee',
  departmentId: null,
};
const MANAGER: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-0000000000b1',
  name: 'خالد',
  role: 'department_manager',
  departmentId: null,
};
const NOW = new Date('2026-12-07T09:00:00Z');

function setup(log: SystemLogWriter = new InMemorySystemLogWriter()) {
  const requests: RequestRecord[] = CLOSING_STUB_REQUESTS.map((r) => ({
    ...r,
  }));
  const history: Record<string, StatusHistoryRecord[]> = {};
  for (const [id, rows] of Object.entries(CLOSING_STUB_HISTORY)) {
    history[id] = rows.map((h) => ({ ...h }));
  }
  const repo = new InMemoryRequestClosingRepository(requests, history);
  return {
    service: new RequestClosingService(repo, log),
    requests,
    history,
    log,
  };
}

const RESOLVED_OWN = CLOSING_STUB_REQUESTS[0].requestId; // Sara · resolved
const OTHERS = CLOSING_STUB_REQUESTS[2].requestId; // Omar · resolved
const IN_PROGRESS = CLOSING_STUB_REQUESTS[3].requestId; // Sara · in_progress

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('expected the call to fail');
}

describe('RequestClosingService.closeRequest (T-205)', () => {
  it('T-205 AC-235: the employee closes their own resolved request', async () => {
    const { service, requests, history } = setup();
    const result = await service.closeRequest(SARA, RESOLVED_OWN, {}, NOW);
    expect(result.request.status).toBe('closed');
    expect(requests.find((r) => r.requestId === RESOLVED_OWN)?.status).toBe(
      'closed',
    );
    const last = history[RESOLVED_OWN].at(-1);
    expect(last?.oldStatus).toBe('resolved');
    expect(last?.newStatus).toBe('closed');
    expect(last?.changedAt).toEqual(NOW);
    expect(last?.changedBy?.userId).toBe(SARA.userId);
    expect(result.historyItem.newStatus).toBe('closed');
  });

  it('T-205 AC-235: the optional note is trimmed and stored; empty becomes null', async () => {
    const a = setup();
    await a.service.closeRequest(
      SARA,
      RESOLVED_OWN,
      { note: '  شكرًا  ' },
      NOW,
    );
    expect(a.history[RESOLVED_OWN].at(-1)?.note).toBe('شكرًا');
    const b = setup();
    await b.service.closeRequest(SARA, RESOLVED_OWN, { note: '   ' }, NOW);
    expect(b.history[RESOLVED_OWN].at(-1)?.note).toBeNull();
  });

  it('T-205 AC-235: a request that is not «resolved» answers 409', async () => {
    const { service } = setup();
    const error = await failure(
      service.closeRequest(SARA, IN_PROGRESS, {}, NOW),
    );
    expect(error.status).toBe(409);
    expect(error.code).toBe('REQUEST_NOT_RESOLVED');
    expect(error.messageAr).toBeTruthy();
  });

  it('T-205 AC-235: closing twice — the second call answers 409', async () => {
    const { service } = setup();
    await service.closeRequest(SARA, RESOLVED_OWN, {}, NOW);
    const error = await failure(
      service.closeRequest(SARA, RESOLVED_OWN, {}, NOW),
    );
    expect(error.status).toBe(409);
  });

  it("T-205 AC-235: another employee's request answers 403 and stays resolved", async () => {
    const { service, requests } = setup();
    const error = await failure(service.closeRequest(SARA, OTHERS, {}, NOW));
    expect(error.status).toBe(403);
    expect(requests.find((r) => r.requestId === OTHERS)?.status).toBe(
      'resolved',
    );
  });

  it('T-205 AC-235: only an employee may close — a manager gets 403', async () => {
    const { service } = setup();
    const error = await failure(
      service.closeRequest(MANAGER, RESOLVED_OWN, {}, NOW),
    );
    expect(error.status).toBe(403);
  });

  it('T-205 AC-235: unknown id → 404, malformed id → 400, bad note → 400', async () => {
    const { service } = setup();
    const missing = '00000000-0000-4000-8000-0000000009ff';
    expect(
      (await failure(service.closeRequest(SARA, missing, {}, NOW))).status,
    ).toBe(404);
    expect(
      (await failure(service.closeRequest(SARA, 'abc', {}, NOW))).status,
    ).toBe(400);
    const bad = await failure(
      service.closeRequest(SARA, RESOLVED_OWN, { note: 42 }, NOW),
    );
    expect(bad.status).toBe(400);
    expect(bad.code).toBe('VALIDATION_ERROR');
  });

  it('T-205 AC-235: the close is written to system_logs', async () => {
    const { service, log } = setup();
    await service.closeRequest(SARA, RESOLVED_OWN, {}, NOW);
    const entries = (log as InMemorySystemLogWriter).entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].action).toBe(ACTION_REQUEST_CLOSED);
    expect(entries[0].userId).toBe(SARA.userId);
  });

  it('T-205 AC-235: a failing system log does not turn the close into an error', async () => {
    const failing: SystemLogWriter = {
      record: () => Promise.reject(new Error('log down')),
    };
    const { service, requests } = setup(failing);
    const result = await service.closeRequest(SARA, RESOLVED_OWN, {}, NOW);
    expect(result.request.status).toBe('closed');
    expect(requests.find((r) => r.requestId === RESOLVED_OWN)?.status).toBe(
      'closed',
    );
  });

  it('T-205 AC-235: the response never leaks priority, assignee or aiDecision', async () => {
    const { service } = setup();
    const result = await service.closeRequest(SARA, RESOLVED_OWN, {}, NOW);
    for (const key of ['priority', 'assignee', 'aiDecision']) {
      expect(key in result.request).toBe(false);
    }
  });
});
