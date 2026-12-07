import { workingDaysElapsed } from './working-days';

// 2026-12-03 is a Thursday · 12-04 Friday · 12-05 Saturday · 12-06 Sunday · 12-09 Wednesday.
describe('workingDaysElapsed (T-205)', () => {
  it('T-205 AC-236: counts the working days after the day it became resolved', () => {
    // Sunday → Wednesday = Mon, Tue, Wed
    expect(
      workingDaysElapsed(
        new Date('2026-12-06T10:00:00Z'),
        new Date('2026-12-09T10:00:00Z'),
      ),
    ).toBe(3);
    // Sunday → Thursday = 4
    expect(
      workingDaysElapsed(
        new Date('2026-12-06T10:00:00Z'),
        new Date('2026-12-10T10:00:00Z'),
      ),
    ).toBe(4);
  });

  it('T-205 AC-236: Friday and Saturday do not count', () => {
    // Thursday → Sunday: Fri and Sat are skipped, Sunday counts = 1
    expect(
      workingDaysElapsed(
        new Date('2026-12-03T10:00:00Z'),
        new Date('2026-12-06T10:00:00Z'),
      ),
    ).toBe(1);
    // Thursday → Saturday = 0
    expect(
      workingDaysElapsed(
        new Date('2026-12-03T10:00:00Z'),
        new Date('2026-12-05T10:00:00Z'),
      ),
    ).toBe(0);
  });

  it('T-205 AC-236: days are counted in Riyadh time (UTC+3)', () => {
    // 22:30Z on Thursday is already 01:30 Friday in Riyadh, so Thursday-evening UTC → Sunday morning = 1
    expect(
      workingDaysElapsed(
        new Date('2026-12-03T22:30:00Z'),
        new Date('2026-12-06T05:00:00Z'),
      ),
    ).toBe(1);
  });

  it('T-205 AC-236: the same day, or a time in the past, counts 0', () => {
    expect(
      workingDaysElapsed(
        new Date('2026-12-06T08:00:00Z'),
        new Date('2026-12-06T12:00:00Z'),
      ),
    ).toBe(0);
    expect(
      workingDaysElapsed(
        new Date('2026-12-09T08:00:00Z'),
        new Date('2026-12-06T08:00:00Z'),
      ),
    ).toBe(0);
  });
});
