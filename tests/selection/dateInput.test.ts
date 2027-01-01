import { describe, expect, it } from 'vitest';
import { localDateInputToMs } from '../../src/selection/dateInput';

describe('localDateInputToMs', () => {
  it('parses YYYY-MM-DD as local midnight (no UTC offset shift)', () => {
    const ms = localDateInputToMs('2026-01-15', false);
    expect(ms).toBe(new Date(2026, 0, 15, 0, 0, 0, 0).getTime());
    const d = new Date(ms as number);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(0);
    expect(d.getDate()).toBe(15);
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
  });

  it('maps the end bound to local 23:59:59.999 of the same day', () => {
    const ms = localDateInputToMs('2026-03-08', true);
    const d = new Date(ms as number);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(2);
    expect(d.getDate()).toBe(8);
    expect(d.getHours()).toBe(23);
    expect(d.getMinutes()).toBe(59);
    expect(d.getSeconds()).toBe(59);
    expect(d.getMilliseconds()).toBe(999);
    expect(ms).toBe(new Date(2026, 2, 9, 0, 0, 0, 0).getTime() - 1);
  });

  it('is not skewed by the browser UTC valueAsNumber semantics', () => {
    // Regression: valueAsNumber for 2026-01-15 is UTC midnight; in UTC+8 that
    // used to mean 08:00 local, shifting the whole custom range by 8 hours.
    const after = localDateInputToMs('2026-01-15', false) as number;
    const utcMidnight = Date.UTC(2026, 0, 15);
    if (new Date(utcMidnight).getTimezoneOffset() !== 0) {
      expect(after).not.toBe(utcMidnight);
    }
    expect(new Date(after).getHours()).toBe(0);
  });

  it('returns undefined for empty or malformed input', () => {
    expect(localDateInputToMs('', false)).toBeUndefined();
    expect(localDateInputToMs('not-a-date', true)).toBeUndefined();
    expect(localDateInputToMs('2026-1-5', false)).toBeUndefined();
  });

  it('rejects calendar dates that would silently roll over', () => {
    expect(localDateInputToMs('2026-02-31', false)).toBeUndefined();
    expect(localDateInputToMs('2026-13-01', true)).toBeUndefined();
  });
});
