import { describe, expect, it } from 'vitest';
import { renderKnowledgeContext } from './knowledge-context.js';

const chunk = (title: string) => ({
  title,
  content: `Content about ${title}.`,
  source: `Source for ${title}`,
});

describe('renderKnowledgeContext', () => {
  it('renders nothing when retrieval found nothing', () => {
    // Must be empty, not an empty block: an empty <reference_knowledge> tag
    // invites the model to comment on having no material.
    expect(renderKnowledgeContext([])).toBe('');
  });

  it('includes every chunk with its content and source', () => {
    const out = renderKnowledgeContext([chunk('Protein intake'), chunk('Sleep')]);
    expect(out).toContain('Protein intake');
    expect(out).toContain('Content about Sleep.');
    expect(out).toContain('Source for Protein intake');
  });

  it('numbers chunks and delimits the block', () => {
    const out = renderKnowledgeContext([chunk('A'), chunk('B')]);
    expect(out).toContain('[1] A');
    expect(out).toContain('[2] B');
    expect(out).toContain('<reference_knowledge>');
    expect(out).toContain('</reference_knowledge>');
  });

  it('instructs the model to discard irrelevant chunks', () => {
    // This is the guardrail for the measured overlap between correct and
    // irrelevant retrieval scores - no threshold can do this job.
    const out = renderKnowledgeContext([chunk('A')]);
    expect(out).toMatch(/ignore the rest/i);
    expect(out).toMatch(/may have nothing to do with/i);
  });

  it('subordinates general knowledge to the user own numbers', () => {
    const out = renderKnowledgeContext([chunk('A')]);
    expect(out).toMatch(/NEVER overrides/);
    expect(out).toMatch(/facts blocks|tool results/);
  });

  it('tells the model not to leak the retrieval mechanism to the user', () => {
    const out = renderKnowledgeContext([chunk('A')]);
    expect(out).toMatch(/Never mention that you were given reference material/i);
  });
});
