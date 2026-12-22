import { describe, expect, it } from 'vitest';
import { addDaysIso, dateToIso, isoToUtcMidnight, startOfIsoWeek } from './date.js';

describe('date helpers', () => {
  it('round-trips YYYY-MM-DD through UTC midnight', () => {
    const iso = '2026-07-17';
    const d = isoToUtcMidnight(iso);
    expect(d.toISOString()).toBe('2026-07-17T00:00:00.000Z');
    expect(dateToIso(d)).toBe(iso);
  });

  it('dateToIso strips time component', () => {
    expect(dateToIso(new Date('2026-01-05T18:30:00.000Z'))).toBe('2026-01-05');
  });

  it('addDaysIso adds and crosses month boundaries', () => {
    expect(addDaysIso('2026-07-17', 6)).toBe('2026-07-23');
    expect(addDaysIso('2026-07-30', 5)).toBe('2026-08-04');
  });

  it('startOfIsoWeek returns the Monday of that week', () => {
    // 2026-07-17 is a Friday -> Monday is 2026-07-13
    expect(startOfIsoWeek('2026-07-17')).toBe('2026-07-13');
    // A Monday maps to itself
    expect(startOfIsoWeek('2026-07-13')).toBe('2026-07-13');
    // A Sunday maps back to that week's Monday
    expect(startOfIsoWeek('2026-07-19')).toBe('2026-07-13');
  });
});
