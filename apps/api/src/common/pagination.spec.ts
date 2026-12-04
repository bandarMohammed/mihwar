import { paginated, parsePagination } from './pagination';
import { thrownApiError } from './test-helpers';

describe('T-002: list answers (AC-006)', () => {
  it('T-002: AC-006 missing page and pageSize use the defaults', () => {
    expect(parsePagination({})).toEqual({ page: 1, pageSize: 20 });
  });

  it('T-002: AC-006 valid values from a query string are accepted', () => {
    expect(parsePagination({ page: '3', pageSize: '100' })).toEqual({
      page: 3,
      pageSize: 100,
    });
    expect(parsePagination({ page: '1', pageSize: '1' })).toEqual({
      page: 1,
      pageSize: 1,
    });
  });

  it.each(['0', '-1', 'abc', '1.5'])(
    'T-002: AC-006 page=%s returns 400',
    (page) => {
      const e = thrownApiError(() => parsePagination({ page }));
      expect(e.status).toBe(400);
      expect(e.code).toBe('VALIDATION_ERROR');
    },
  );

  it.each(['0', '101', '-5', 'x'])(
    'T-002: AC-006 pageSize=%s returns 400',
    (pageSize) => {
      const e = thrownApiError(() => parsePagination({ pageSize }));
      expect(e.status).toBe(400);
    },
  );

  it('T-002: AC-006 the wrapper has items, total, page and pageSize; an empty list is valid', () => {
    expect(paginated([], 0, 1, 20)).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    expect(paginated(['a'], 41, 2, 20)).toEqual({
      items: ['a'],
      total: 41,
      page: 2,
      pageSize: 20,
    });
  });
});
