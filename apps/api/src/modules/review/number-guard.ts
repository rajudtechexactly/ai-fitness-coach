/**
 * Verifies that AI-written narrative contains no numbers the deterministic
 * layer did not produce.
 *
 * This is the enforcement half of this project's core rule. M14's persona TELLS
 * the model never to invent or recalculate a number, but an instruction is a
 * request: in M18 this very model looked at a correct 191 g figure and described
 * it as "slightly below" a range it was actually above. A fabricated weight loss
 * in a coaching report is exactly the kind of error a user would believe.
 *
 * Pure and dependency-free so it is unit tested exhaustively.
 */

/**
 * Small integers appear constantly in ordinary coaching prose ("three sets",
 * "next 7 days", "1 or 2 rest days") and carry no claim about the user's data.
 * Allowing them avoids drowning real violations in false positives.
 */
const COMMON_SMALL_INTEGER_MAX = 10;

/** Rounding slack: the model may render 0.60 as 0.6, or 56.5% as 57%. */
const TOLERANCE = 0.051;

export interface NumberGuardResult {
  ok: boolean;
  /** Numbers found in the text that no allowed value explains. */
  violations: number[];
}

/**
 * Pull every number out of prose. Handles decimals and thousands separators,
 * and ignores the digits inside dates like 2026-07-20.
 */
export function extractNumbers(text: string): number[] {
  const withoutDates = text.replace(/\d{4}-\d{2}-\d{2}/g, ' ');
  const matches = withoutDates.match(/-?\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
  return matches
    .map((m) => Number(m.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n));
}

/**
 * Check narrative numbers against the values the deterministic layer computed.
 *
 * Comparison is on absolute value: the model may write "you lost 0.6 kg" where
 * the stat is -0.6. The direction is prose, not a different number.
 */
export function verifyNumbers(text: string, allowed: Array<number | null>): NumberGuardResult {
  const allowedAbs = allowed
    .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    .map(Math.abs);

  const violations = extractNumbers(text)
    .map(Math.abs)
    .filter((n) => {
      if (Number.isInteger(n) && n <= COMMON_SMALL_INTEGER_MAX) return false;
      return !allowedAbs.some((a) => Math.abs(a - n) <= TOLERANCE);
    });

  return {
    ok: violations.length === 0,
    // Deduplicate so one repeated bad number is reported once.
    violations: [...new Set(violations)],
  };
}

/** Human-readable correction fed back to the model on retry. */
export function describeViolations(violations: number[]): string {
  return (
    `Your previous draft contained numbers that are not in the data you were given: ` +
    `${violations.join(', ')}. Rewrite it using ONLY the figures from the facts block, ` +
    `and do not calculate any new numbers from them.`
  );
}
