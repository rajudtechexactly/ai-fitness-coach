/**
 * Pure conversation-memory logic: how much history to replay, and what to fold
 * into the rolling summary. No I/O, no LLM - deterministic and unit-tested,
 * following the same "pure core" pattern as fitness-math and weekly-analyzer.
 */

export type MemoryRole = 'USER' | 'ASSISTANT';

export interface MemoryMessage {
  role: MemoryRole;
  content: string;
  tokenEstimate: number;
  createdAt: Date;
}

/**
 * Rough token estimate. English averages ~4 characters per token, which is
 * close enough to budget context and costs nothing. A real tokenizer would be
 * exact but is model-specific and would pull in a heavy dependency - and being
 * slightly conservative here only means replaying marginally less history.
 */
export const CHARS_PER_TOKEN = 4;

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

/** Tokens of verbatim history replayed on each turn. */
export const HISTORY_TOKEN_BUDGET = 1500;

/**
 * Once un-summarized history exceeds this, the oldest part is folded into the
 * rolling summary. Comfortably above the replay budget so summarization is
 * occasional (roughly every ten turns), not every turn.
 */
export const SUMMARIZE_WHEN_TOKENS_EXCEED = 3000;

export interface MemoryWindow {
  /** Chronological, oldest first - the order the model expects. */
  messages: MemoryMessage[];
  /** How many older messages did not fit. */
  droppedCount: number;
  tokensUsed: number;
}

/**
 * Select the most recent messages that fit the budget, returned oldest-first.
 * Walks backwards from the newest because recency matters most: if something
 * has to go, it should be the oldest turn.
 */
export function selectWindow(
  messages: MemoryMessage[],
  budget: number = HISTORY_TOKEN_BUDGET,
): MemoryWindow {
  const selected: MemoryMessage[] = [];
  let tokensUsed = 0;

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]!;
    if (tokensUsed + message.tokenEstimate > budget) break;
    tokensUsed += message.tokenEstimate;
    selected.push(message);
  }

  selected.reverse();
  return {
    messages: selected,
    droppedCount: messages.length - selected.length,
    tokensUsed,
  };
}

export interface SummarySplit {
  /** Older messages to fold into the rolling summary. */
  toSummarize: MemoryMessage[];
  /** Recent messages that stay verbatim. */
  toKeep: MemoryMessage[];
}

/**
 * Decide what to compress. Everything beyond the replay budget is summarized,
 * so the verbatim window is preserved exactly and only genuinely-old turns are
 * lost to compression.
 */
export function splitForSummary(
  messages: MemoryMessage[],
  keepBudget: number = HISTORY_TOKEN_BUDGET,
): SummarySplit {
  const window = selectWindow(messages, keepBudget);
  const keepFrom = messages.length - window.messages.length;
  return {
    toSummarize: messages.slice(0, keepFrom),
    toKeep: messages.slice(keepFrom),
  };
}

/** Total estimated tokens across a set of messages. */
export function totalTokens(messages: MemoryMessage[]): number {
  return messages.reduce((sum, m) => sum + m.tokenEstimate, 0);
}

export function shouldSummarize(
  messages: MemoryMessage[],
  threshold: number = SUMMARIZE_WHEN_TOKENS_EXCEED,
): boolean {
  return totalTokens(messages) > threshold;
}

/**
 * Render the rolling summary for injection into the system prompt. Explicitly
 * labelled as earlier conversation so the model does not confuse it with the
 * <facts> blocks, which are the only source of numbers.
 */
export function renderSummarySection(summary: string | null): string {
  if (!summary) return '';
  return `\n\n<earlier_conversation_summary>\n${summary}\n</earlier_conversation_summary>`;
}

/** Derive a short thread title from the opening message. */
export function deriveTitle(firstMessage: string, maxLength = 60): string {
  const flat = firstMessage.replace(/\s+/g, ' ').trim();
  if (flat.length <= maxLength) return flat;
  // Prefer cutting at a word boundary so titles do not end mid-word.
  const cut = flat.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}...`;
}
