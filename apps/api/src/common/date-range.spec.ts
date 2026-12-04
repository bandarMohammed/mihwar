import { parseDateRange, parseIsoDate, toIsoString } from './date-range';
import { thrownApiError } from './test-helpers';

describe('T-002: dates (AC-007, AC-008)', () => {
  it.each([
    '2026-12-01',
    '2026-12-01T10:30',
    '2026-12-01T10:30:15Z',
    '2026-12-01T10:30:15.123+03:00',
  ])('T-002: AC-007 %s is accepted as ISO 8601', (value) => {
    expect(Number.isNaN(parseIsoDate(value, 'from').getTime())).toBe(false);
  });

  it.each([
    '01/12/2026',
    '2026-13-01',
    '2026-02-30',
    '2026-12-01T25:00',
    'yesterday',
    '',
  ])('T-002: AC-007 %p returns 400', (value) => {
    expect(thrownApiError(() => parseIsoDate(value, 'from')).status).toBe(400);
  });

  it('T-002: AC-007 from after to returns 400', () => {
    const e = thrownApiError(() =>
      parseDateRange({ from: '2026-12-10', to: '2026-12-01' }),
    );
    expect(e.status).toBe(400);
    expect(e.messageAr).toMatch(/[\u0600-\u06FF]/);
  });

  it('T-002: AC-007 from equal to to, or only one of them, is fine', () => {
    expect(
      parseDateRange({ from: '2026-12-01', to: '2026-12-01' }).from,
    ).toBeDefined();
    expect(parseDateRange({ from: '2026-12-01' }).to).toBeUndefined();
    expect(parseDateRange({})).toEqual({ from: undefined, to: undefined });
  });

  it('T-002: AC-008 an offset is respected and the output carries an explicit zone', () => {
    const d = parseIsoDate('2026-12-01T10:00:00+03:00', 'from');
    expect(toIsoString(d)).toBe('2026-12-01T07:00:00.000Z');
  });

  it('T-002: AC-008 a date-time without an offset is read as UTC', () => {
    expect(toIsoString(parseIsoDate('2026-12-01T10:00', 'from'))).toBe(
      '2026-12-01T10:00:00.000Z',
    );
  });
});
