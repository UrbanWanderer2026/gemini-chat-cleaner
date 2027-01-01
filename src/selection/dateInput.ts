/**
 * Converts an `<input type="date">` value (YYYY-MM-DD) into epoch milliseconds
 * using LOCAL midnight instead of `input.valueAsNumber` (which the HTML spec
 * defines as UTC midnight and therefore shifts the range by the local UTC
 * offset, e.g. 8 hours in UTC+8).
 *
 * Returns `undefined` for empty, malformed or calendar-invalid dates so that
 * a bad bound never silently widens a destructive selection.
 */
const DATE_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function localDateInputToMs(value: string, isEndOfDay: boolean): number | undefined {
  const match = DATE_INPUT_RE.exec(value.trim());
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  if (Number.isNaN(start)) {
    return undefined;
  }
  // Reject dates that auto-rolled over (e.g. 2026-02-31 -> 2026-03-03).
  const check = new Date(start);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return undefined;
  }
  if (!isEndOfDay) {
    return start;
  }
  // Next local midnight minus 1 ms => 23:59:59.999 local of the same day.
  return new Date(year, month - 1, day + 1, 0, 0, 0, 0).getTime() - 1;
}
