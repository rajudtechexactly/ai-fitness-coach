/**
 * Deterministic renderers for the FACTS blocks embedded in prompts.
 *
 * These exist so computed numbers reach the model in exactly one shape, with
 * explicit "not recorded" for missing data. A model that is shown a blank or a
 * silently-omitted field will invent one; a model shown "not recorded" says so.
 */

export type FactValue = string | number | boolean | null | undefined;

export interface Fact {
  label: string;
  value: FactValue;
  /** Appended to numeric values, e.g. 'kg', 'g', 'h', '%'. */
  unit?: string;
}

/** Explicit marker for absent data - never leave a fact blank. */
export const NOT_RECORDED = 'not recorded';

/** '%' reads as a suffix, every other unit takes a space: '57%' but '82 kg'. */
function withUnit(rendered: string, unit?: string): string {
  if (!unit) return rendered;
  return unit === '%' ? `${rendered}%` : `${rendered} ${unit}`;
}

export function formatValue(value: FactValue, unit?: string): string {
  if (value === null || value === undefined || value === '') return NOT_RECORDED;
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return NOT_RECORDED;
    // Trim float noise without forcing decimals on whole numbers.
    const rendered = Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
    return withUnit(rendered, unit);
  }
  return withUnit(value, unit);
}

/**
 * Render a delimited block of facts. XML-style tags give the model an
 * unambiguous boundary, which matters when we also pass free text.
 */
export function factsBlock(name: string, facts: Fact[]): string {
  const lines = facts.map((f) => `- ${f.label}: ${formatValue(f.value, f.unit)}`);
  return `<${name}>\n${lines.join('\n')}\n</${name}>`;
}

/** Render a labelled block of free-form lines (meal lists, exercise lists). */
export function listBlock(name: string, items: string[]): string {
  if (items.length === 0) return `<${name}>\n- none\n</${name}>`;
  return `<${name}>\n${items.map((i) => `- ${i}`).join('\n')}\n</${name}>`;
}
