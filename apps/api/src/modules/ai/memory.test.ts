import { describe, expect, it } from 'vitest';
import {
  HISTORY_TOKEN_BUDGET,
  deriveTitle,
  estimateTokens,
  renderSummarySection,
  selectWindow,
  shouldSummarize,
  splitForSummary,
  totalTokens,
  type MemoryMessage,
} from './memory.js';

/** Build a message whose token estimate is exactly `tokens`. */
function msg(tokens: number, role: MemoryMessage['role'] = 'USER', label = ''): MemoryMessage {
  const content = label || 'x'.repeat(tokens * 4);
  return { role, content, tokenEstimate: tokens, createdAt: new Date(2026, 0, 1) };
}

describe('estimateTokens', () => {
  it('approximates four characters per token, rounding up', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcde')).toBe(2);
  });
});

describe('selectWindow', () => {
  it('keeps the newest messages and returns them oldest-first', () => {
    const messages = [msg(10, 'USER', 'first'), msg(10, 'ASSISTANT', 'second'), msg(10, 'USER', 'third')];
    const window = selectWindow(messages, 25);
    // Budget fits two: the two most recent.
    expect(window.messages.map((m) => m.content)).toEqual(['second', 'third']);
    expect(window.droppedCount).toBe(1);
    expect(window.tokensUsed).toBe(20);
  });

  it('returns everything when the whole history fits', () => {
    const messages = [msg(5), msg(5)];
    const window = selectWindow(messages, 1000);
    expect(window.messages).toHaveLength(2);
    expect(window.droppedCount).toBe(0);
  });

  it('handles an empty history', () => {
    expect(selectWindow([], 100)).toEqual({ messages: [], droppedCount: 0, tokensUsed: 0 });
  });

  it('never exceeds the budget', () => {
    const messages = Array.from({ length: 50 }, () => msg(100));
    const window = selectWindow(messages, HISTORY_TOKEN_BUDGET);
    expect(window.tokensUsed).toBeLessThanOrEqual(HISTORY_TOKEN_BUDGET);
    expect(window.droppedCount).toBeGreaterThan(0);
  });

  it('drops a single message too large for the budget rather than overflowing', () => {
    const window = selectWindow([msg(5000)], 100);
    expect(window.messages).toHaveLength(0);
    expect(window.tokensUsed).toBe(0);
  });
});

describe('splitForSummary', () => {
  it('compresses only what falls outside the verbatim window', () => {
    const messages = [
      msg(10, 'USER', 'oldest'),
      msg(10, 'ASSISTANT', 'older'),
      msg(10, 'USER', 'recent'),
    ];
    const { toSummarize, toKeep } = splitForSummary(messages, 20);
    expect(toSummarize.map((m) => m.content)).toEqual(['oldest']);
    expect(toKeep.map((m) => m.content)).toEqual(['older', 'recent']);
  });

  it('summarizes nothing when everything still fits', () => {
    const { toSummarize, toKeep } = splitForSummary([msg(5), msg(5)], 1000);
    expect(toSummarize).toHaveLength(0);
    expect(toKeep).toHaveLength(2);
  });

  it('loses no message - the split is exhaustive', () => {
    const messages = Array.from({ length: 20 }, (_, i) => msg(50, 'USER', `m${i}`));
    const { toSummarize, toKeep } = splitForSummary(messages, 200);
    expect([...toSummarize, ...toKeep].map((m) => m.content)).toEqual(
      messages.map((m) => m.content),
    );
  });
});

describe('shouldSummarize', () => {
  it('triggers only once the backlog passes the threshold', () => {
    expect(shouldSummarize([msg(100)], 500)).toBe(false);
    expect(shouldSummarize([msg(300), msg(300)], 500)).toBe(true);
  });

  it('totals tokens across messages', () => {
    expect(totalTokens([msg(10), msg(15)])).toBe(25);
  });
});

describe('renderSummarySection', () => {
  it('renders nothing when there is no summary', () => {
    expect(renderSummarySection(null)).toBe('');
  });

  it('labels the summary so it is not mistaken for the facts blocks', () => {
    const out = renderSummarySection('User has a knee injury.');
    expect(out).toContain('<earlier_conversation_summary>');
    expect(out).toContain('User has a knee injury.');
  });
});

describe('deriveTitle', () => {
  it('uses a short message as-is', () => {
    expect(deriveTitle('How much protein?')).toBe('How much protein?');
  });

  it('collapses whitespace', () => {
    expect(deriveTitle('How   much\n\nprotein?')).toBe('How much protein?');
  });

  it('truncates long messages at a word boundary', () => {
    const title = deriveTitle('a'.repeat(20) + ' ' + 'b'.repeat(80), 30);
    expect(title.length).toBeLessThanOrEqual(33);
    expect(title.endsWith('...')).toBe(true);
    // Cut on the space rather than mid-word.
    expect(title).toBe('a'.repeat(20) + '...');
  });

  it('hard-cuts a single very long word', () => {
    const title = deriveTitle('z'.repeat(100), 20);
    expect(title).toBe('z'.repeat(20) + '...');
  });
});
