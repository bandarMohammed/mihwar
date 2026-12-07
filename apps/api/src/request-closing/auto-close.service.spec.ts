import type {
  RequestRecord,
  StatusHistoryRecord,
} from '../requests/request.types';
import { AutoCloseService } from './auto-close.service';
import {
  CLOSING_STUB_HISTORY,
  CLOSING_STUB_REQUESTS,
} from './stubs/closing-stub-data';
import { InMemoryRequestClosingRepository } from './stubs/in-memory-request-closing.repository';
import { InMemorySystemLogWriter } from './stubs/in-memory-system-log.writer';
import { StubAutoCloseSettings } from './stubs/stub-auto-close-settings';
import { ACTION_REQUEST_AUTO_CLOSED } from './system-log-writer';
import type { RequestClosingRepository } from './request-closing.repository';

// The stub requests became «resolved» on 2026-11-30 (Monday).
// Working days after it (Fri/Sat off): Tue 1, Wed 2, Thu 3, Sun 4, Mon 5 …
const TUESDAY_DEC_1 = new Date('2026-12-01T09:00:00Z'); // 1 working day
const THURSDAY_DEC_3 = new Date('2026-12-03T09:00:00Z'); // 3 working days
const SUNDAY_DEC_6 = new Date('2026-12-06T09:00:00Z'); // 4 working days

const [R1, R2, R3, IN_PROGRESS] = CLOSING_STUB_REQUESTS.map((r) => r.requestId);

function setup(
  days = 3,
  wrap?: (r: RequestClosingRepository) => RequestClosingRepository,
) {
  const requests: RequestRecord[] = CLOSING_STUB_REQUESTS.map((r) => ({
    ...r,
  }));
  const history: Record<string, StatusHistoryRecord[]> = {};
  for (const [id, rows] of Object.entries(CLOSING_STUB_HISTORY)) {
    history[id] = rows.map((h) => ({ ...h }));
  }
  const base = new InMemoryRequestClosingRepository(requests, history);
  const settings = new StubAutoCloseSettings(days);
  const log = new InMemorySystemLogWriter();
  const service = new AutoCloseService(wrap ? wrap(base) : base, settings, log);
  return { service, settings, log, requests, history };
}

const statusOf = (requests: RequestRecord[], id: string) =>
  requests.find((r) => r.requestId === id)?.status;

describe('AutoCloseService (T-205)', () => {
  it('T-205 AC-236: closes requests resolved for more than auto_close_days working days', async () => {
    const { service, requests, history } = setup(3);
    const result = await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    expect(result.closed.sort()).toEqual([R1, R2, R3].sort());
    expect(statusOf(requests, R1)).toBe('closed');
    const last = history[R1].at(-1);
    expect(last?.newStatus).toBe('closed');
    expect(last?.changedBy).toBeNull(); // «النظام»
    expect(last?.changedAt).toEqual(SUNDAY_DEC_6);
  });

  it('T-205 AC-236: exactly auto_close_days working days is not enough', async () => {
    const { service, requests } = setup(3);
    const result = await service.closeStaleResolvedRequests(THURSDAY_DEC_3);
    expect(result.closed).toEqual([]);
    expect(statusOf(requests, R1)).toBe('resolved');
  });

  it('T-205 AC-236: changing the setting changes the duration, with no code change', async () => {
    const { service, settings, requests } = setup(3);
    await service.closeStaleResolvedRequests(TUESDAY_DEC_1);
    expect(statusOf(requests, R1)).toBe('resolved');
    settings.set(1); // 1 working day → needs MORE than 1
    expect(
      (await service.closeStaleResolvedRequests(TUESDAY_DEC_1)).closed,
    ).toEqual([]);
    const wed = new Date('2026-12-02T09:00:00Z'); // 2 working days > 1
    expect((await service.closeStaleResolvedRequests(wed)).closed).toHaveLength(
      3,
    );
  });

  it('T-205 AC-236: requests that are not «resolved» are never touched', async () => {
    const { service, requests } = setup(3);
    await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    expect(statusOf(requests, IN_PROGRESS)).toBe('in_progress');
  });

  it('T-205 AC-236: every automatic close is written to system_logs', async () => {
    const { service, log } = setup(3);
    await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    expect(log.entries).toHaveLength(3);
    expect(
      log.entries.every((e) => e.action === ACTION_REQUEST_AUTO_CLOSED),
    ).toBe(true);
    expect(log.entries.every((e) => e.userId === null)).toBe(true);
  });

  it('T-205 AC-236: a wrong setting closes nothing', async () => {
    for (const bad of [0, -2, 1.5, Number.NaN]) {
      const { service, requests } = setup(bad);
      const result = await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
      expect(result.closed).toEqual([]);
      expect(statusOf(requests, R1)).toBe('resolved');
    }
  });

  it('T-205 AC-236: running it twice closes nothing the second time', async () => {
    const { service } = setup(3);
    await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    const second = await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    expect(second.closed).toEqual([]);
  });

  it('T-205 AC-236: one failing request does not stop the others', async () => {
    const { service, requests } = setup(3, (base) => ({
      findById: (id) => base.findById(id),
      findResolved: () => base.findResolved(),
      closeIfResolved: (id, entry) =>
        id === R1
          ? Promise.reject(new Error('db down'))
          : base.closeIfResolved(id, entry),
    }));
    const result = await service.closeStaleResolvedRequests(SUNDAY_DEC_6);
    expect(result.failed).toEqual([R1]);
    expect(result.closed.sort()).toEqual([R2, R3].sort());
    expect(statusOf(requests, R1)).toBe('resolved');
    expect(statusOf(requests, R2)).toBe('closed');
  });
});
