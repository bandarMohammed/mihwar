import { ApiError } from './api-error';

// T-002 · AC-007 (ISO 8601 filters) and AC-008 (times carry a time zone).

const ISO_8601 =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

function invalid(field: string): ApiError {
  return new ApiError(
    400,
    'VALIDATION_ERROR',
    `التاريخ في الحقل ${field} يجب أن يكون بصيغة ISO 8601`,
  );
}

/**
 * Strict ISO 8601: `2026-12-01` or `2026-12-01T10:30[:00[.123]][Z|+03:00]`.
 * A date-time without an offset is read as UTC.
 */
export function parseIsoDate(value: unknown, field: string): Date {
  if (typeof value !== 'string') throw invalid(field);
  const m = ISO_8601.exec(value.trim());
  if (!m) throw invalid(field);

  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const hour = m[4] === undefined ? 0 : Number(m[4]);
  const minute = m[5] === undefined ? 0 : Number(m[5]);
  const second = m[6] === undefined ? 0 : Number(m[6]);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw invalid(field);
  }

  const text = value.trim();
  const hasOffset = /(Z|[+-]\d{2}:\d{2})$/.test(text) && text.includes('T');
  const date = new Date(text.includes('T') && !hasOffset ? `${text}Z` : text);
  if (Number.isNaN(date.getTime())) throw invalid(field);
  return date;
}

/** Reads optional `from` / `to`. `from` after `to` → 400. */
export function parseDateRange(query: { from?: unknown; to?: unknown }): {
  from?: Date;
  to?: Date;
} {
  const from =
    query.from === undefined || query.from === ''
      ? undefined
      : parseIsoDate(query.from, 'from');
  const to =
    query.to === undefined || query.to === ''
      ? undefined
      : parseIsoDate(query.to, 'to');
  if (from && to && from.getTime() > to.getTime()) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'تاريخ البداية يجب ألا يكون بعد تاريخ النهاية',
    );
  }
  return { from, to };
}

/** Times leave the API as ISO 8601 with an explicit zone (UTC, `Z`); the screen shows them in the user's time. */
export function toIsoString(date: Date): string {
  return date.toISOString();
}
