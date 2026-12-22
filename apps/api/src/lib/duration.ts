/** Parse a short duration string like "15m", "7d", "1h", "30s" into milliseconds. */
const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

export function durationToMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  const amountStr = match?.[1];
  const unit = match?.[2];
  if (!amountStr || !unit) {
    throw new Error(`Invalid duration: "${value}" (expected e.g. 15m, 1h, 7d)`);
  }
  return Number(amountStr) * UNIT_MS[unit]!;
}
