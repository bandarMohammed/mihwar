// "Working days" for `auto_close_days` (docs/api.md `closeRequest`: proposed 3 working days).
//
// ⚠️ OPEN QUESTION for the coordinator: the docs say "working days" but do not say which
// days are the weekend. Assumed: Friday and Saturday (Saudi Arabia), counted in Riyadh
// time (UTC+3, no daylight saving). To change it, edit `WEEKEND_DAYS` or `OFFSET_HOURS`.

/** 0 = Sunday … 5 = Friday, 6 = Saturday. */
export const WEEKEND_DAYS: readonly number[] = [5, 6];
const OFFSET_HOURS = 3;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
// 1970-01-01 (day number 0) was a Thursday.
const EPOCH_DAY_OF_WEEK = 4;

/** The local calendar day of `date`, as the number of days since 1970-01-01. */
function localDayNumber(date: Date): number {
  return Math.floor((date.getTime() + OFFSET_HOURS * HOUR_MS) / DAY_MS);
}

function isWorkingDay(dayNumber: number, weekend: readonly number[]): boolean {
  const dayOfWeek = (((dayNumber + EPOCH_DAY_OF_WEEK) % 7) + 7) % 7;
  return !weekend.includes(dayOfWeek);
}

/**
 * How many working days have passed after the day of `from`, up to and including the
 * day of `to`. Example (Sun–Thu working): resolved on Sunday, now Wednesday → 3.
 */
export function workingDaysElapsed(
  from: Date,
  to: Date,
  weekend: readonly number[] = WEEKEND_DAYS,
): number {
  const start = localDayNumber(from);
  const end = localDayNumber(to);
  let count = 0;
  for (let day = start + 1; day <= end; day += 1) {
    if (isWorkingDay(day, weekend)) count += 1;
  }
  return count;
}
