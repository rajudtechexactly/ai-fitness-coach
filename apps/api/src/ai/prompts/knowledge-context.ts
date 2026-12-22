/**
 * Renders retrieved knowledge for injection into the coach's system prompt.
 *
 * The accompanying rules matter as much as the text. M17 measured that correct
 * retrievals (0.58-0.83 similarity) and irrelevant ones (0.50-0.64) OVERLAP, so
 * no similarity threshold can guarantee every retrieved chunk is relevant.
 * Instructing the model to discard context that does not answer the question is
 * the only layer that handles the overlap - it is a guardrail, not a nicety.
 */

export interface KnowledgeContextChunk {
  title: string;
  content: string;
  source: string;
}

export function renderKnowledgeContext(chunks: KnowledgeContextChunk[]): string {
  if (chunks.length === 0) return '';

  const rendered = chunks
    .map(
      (c, i) =>
        `[${i + 1}] ${c.title}\n${c.content}\nSource: ${c.source}`,
    )
    .join('\n\n');

  return `

<reference_knowledge>
${rendered}
</reference_knowledge>

USING THE REFERENCE KNOWLEDGE
The material above was retrieved by similarity search, so some of it may have nothing to do with what the user actually asked. Read it, use only what genuinely answers their question, and silently ignore the rest. Never mention that you were given reference material, and never apologise for it being irrelevant.

If none of it applies, just answer from your own knowledge as a coach.

When a specific claim above shapes your answer, attribute it briefly and naturally - for example "the research on this is fairly clear" or naming the guideline body. Do not print reference numbers, tags, or the word "source" at the user.

This reference material is general guidance for everyone. It NEVER overrides this user's own numbers from the facts blocks or from tool results, which are always specific to them.`;
}
