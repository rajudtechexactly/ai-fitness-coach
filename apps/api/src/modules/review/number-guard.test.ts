import { describe, expect, it } from 'vitest';
import { describeViolations, extractNumbers, verifyNumbers } from './number-guard.js';

/** Typical computed stats for a week. */
const ALLOWED = [5, 4, 57, 84.2, 83.6, -0.6, 132, 6.4, 168, 36];

describe('extractNumbers', () => {
  it('pulls integers and decimals out of prose', () => {
    expect(extractNumbers('You lost 0.6 kg and trained 4 times.')).toEqual([0.6, 4]);
  });

  it('handles negatives and thousands separators', () => {
    expect(extractNumbers('a -0.6 kg change on 2,870 kcal')).toEqual([-0.6, 2870]);
  });

  it('ignores the digits inside ISO dates', () => {
    // A date is metadata, not a claim about the user's body.
    expect(extractNumbers('For the week 2026-07-13 you averaged 132 g.')).toEqual([132]);
  });

  it('returns nothing for prose with no numbers', () => {
    expect(extractNumbers('Great consistency this week.')).toEqual([]);
  });
});

describe('verifyNumbers', () => {
  it('accepts a narrative that only uses computed figures', () => {
    const text =
      'You trained 4 days and lost 0.6 kg. Protein averaged 132 g against your 168 g target, and sleep averaged 6.4 h.';
    expect(verifyNumbers(text, ALLOWED).ok).toBe(true);
  });

  it('catches an invented weight change - the failure that matters most', () => {
    const result = verifyNumbers('Great work, you lost 2.3 kg this week!', ALLOWED);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain(2.3);
  });

  it('catches a plausible but wrong recalculation', () => {
    // 132/168 is 78.6%, a number the model derived rather than received.
    const result = verifyNumbers('You hit 78.6% of your protein target.', ALLOWED);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain(78.6);
  });

  it('allows small integers that are ordinary prose, not data claims', () => {
    const text = 'Add 1 extra egg at breakfast and take 2 rest days over the next 7 days.';
    expect(verifyNumbers(text, ALLOWED).ok).toBe(true);
  });

  it('tolerates rounding of an allowed value', () => {
    // 84.2 rendered as 84.25, and -0.6 written as 0.6 without the sign.
    expect(verifyNumbers('You are at 84.25 kg, down 0.6 kg.', ALLOWED).ok).toBe(true);
  });

  it('compares on absolute value so direction words are fine', () => {
    expect(verifyNumbers('You lost 0.6 kg.', [-0.6]).ok).toBe(true);
  });

  it('ignores nulls in the allowed set', () => {
    expect(verifyNumbers('Protein averaged 132 g.', [132, null, null]).ok).toBe(true);
  });

  it('reports each bad number once, however often it is repeated', () => {
    const result = verifyNumbers('Down 2.3 kg. That 2.3 kg is great.', ALLOWED);
    expect(result.violations).toEqual([2.3]);
  });

  it('flags every distinct invented number', () => {
    const result = verifyNumbers('You lost 2.3 kg and slept 9.5 hours.', ALLOWED);
    expect(result.violations).toEqual(expect.arrayContaining([2.3, 9.5]));
  });

  it('passes narrative containing no numbers at all', () => {
    expect(verifyNumbers('Your consistency was excellent this week.', ALLOWED).ok).toBe(true);
  });

  it('rejects any number when nothing was computed', () => {
    // With no stats, the model has no basis for stating a figure.
    expect(verifyNumbers('You lost 1.5 kg.', []).ok).toBe(false);
  });
});

describe('describeViolations', () => {
  it('names the offending numbers so the retry can be specific', () => {
    const message = describeViolations([2.3, 78.6]);
    expect(message).toContain('2.3');
    expect(message).toContain('78.6');
    expect(message).toMatch(/do not calculate/i);
  });
});
