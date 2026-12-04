import { ApiError } from './api-error';

// T-002 · AC-006. The default page size is "proposed" in api.md §5.0 — change it here if the coordinator decides otherwise.
export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MIN_PAGE_SIZE = 1;
export const MAX_PAGE_SIZE = 100;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

function toInteger(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim()))
    return Number(value);
  return null;
}

/** Reads `page` and `pageSize` from a query. Missing → defaults. Invalid → 400. */
export function parsePagination(query: {
  page?: unknown;
  pageSize?: unknown;
}): {
  page: number;
  pageSize: number;
} {
  let page = DEFAULT_PAGE;
  let pageSize = DEFAULT_PAGE_SIZE;

  if (query.page !== undefined && query.page !== '') {
    const n = toInteger(query.page);
    if (n === null || n < 1) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'رقم الصفحة يجب أن يكون عددًا صحيحًا من 1 فأكثر',
      );
    }
    page = n;
  }
  if (query.pageSize !== undefined && query.pageSize !== '') {
    const n = toInteger(query.pageSize);
    if (n === null || n < MIN_PAGE_SIZE || n > MAX_PAGE_SIZE) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `حجم الصفحة يجب أن يكون بين ${MIN_PAGE_SIZE} و${MAX_PAGE_SIZE}`,
      );
    }
    pageSize = n;
  }
  return { page, pageSize };
}

/** Every `list…` operation answers with this shape. An empty list is a normal 200. */
export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): Page<T> {
  return { items, total, page, pageSize };
}
