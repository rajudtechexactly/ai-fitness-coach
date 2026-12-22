import { describe, expect, it } from 'vitest';
import { distanceToSimilarity, similarityToMaxDistance, toVectorLiteral } from './vector.js';
import { KNOWLEDGE_CORPUS } from './knowledge-corpus.js';
import { applyRelativeDropoff } from './knowledge.service.js';

const vec = (n: number, fill = 0.1): number[] => Array.from({ length: n }, () => fill);

describe('toVectorLiteral', () => {
  it('renders pgvector text format', () => {
    expect(toVectorLiteral([0.1, 0.2, 0.3], 3)).toBe('[0.1,0.2,0.3]');
  });

  it('rejects a wrong-dimension vector, naming both numbers', () => {
    expect(() => toVectorLiteral(vec(512), 768)).toThrow(/Expected 768.*received 512/);
  });

  it('rejects non-finite values that would corrupt the query', () => {
    expect(() => toVectorLiteral([1, Number.NaN, 3], 3)).toThrow(/non-finite/);
    expect(() => toVectorLiteral([1, Number.POSITIVE_INFINITY, 3], 3)).toThrow(/non-finite/);
  });

  it('rejects non-numeric values that could carry SQL text', () => {
    const hostile = [0.1, "0.2'); DROP TABLE knowledge_chunks;--", 0.3] as unknown as number[];
    expect(() => toVectorLiteral(hostile, 3)).toThrow(/non-finite/);
  });

  it('accepts a full-size embedding', () => {
    expect(toVectorLiteral(vec(768))).toContain('0.1');
  });

  it('handles negative components, which embeddings routinely have', () => {
    expect(toVectorLiteral([-0.5, 0.5, 0], 3)).toBe('[-0.5,0.5,0]');
  });
});

describe('distance/similarity conversion', () => {
  it('maps cosine distance to similarity', () => {
    expect(distanceToSimilarity(0)).toBe(1); // identical
    expect(distanceToSimilarity(1)).toBe(0); // orthogonal
    expect(distanceToSimilarity(0.25)).toBe(0.75);
  });

  it('round-trips with the threshold conversion', () => {
    const minSimilarity = 0.5;
    expect(distanceToSimilarity(similarityToMaxDistance(minSimilarity))).toBe(minSimilarity);
  });
});

describe('applyRelativeDropoff', () => {
  const chunk = (similarity: number, title: string) => ({ similarity, title });

  it('keeps a clearly-best match and drops trailing noise', () => {
    const kept = applyRelativeDropoff(
      [chunk(0.83, 'knee pain'), chunk(0.53, 'soreness'), chunk(0.51, 'volume')],
      0.08,
    );
    expect(kept.map((c) => c.title)).toEqual(['knee pain']);
  });

  it('keeps several chunks when they are genuinely close', () => {
    const kept = applyRelativeDropoff([chunk(0.72, 'a'), chunk(0.7, 'b'), chunk(0.66, 'c')], 0.08);
    expect(kept.map((c) => c.title)).toEqual(['a', 'b', 'c']);
  });

  it('returns nothing for an empty candidate list', () => {
    expect(applyRelativeDropoff([], 0.08)).toEqual([]);
  });

  it('always keeps the top match, whatever its absolute score', () => {
    // The absolute floor is the service's job; this rule is purely relative.
    expect(applyRelativeDropoff([chunk(0.58, 'creatine')], 0.08)).toHaveLength(1);
  });

  it('treats a boundary-distance chunk as kept', () => {
    const kept = applyRelativeDropoff([chunk(0.7, 'a'), chunk(0.62, 'b')], 0.08);
    expect(kept).toHaveLength(2);
  });
});

describe('knowledge corpus', () => {
  it('has unique titles', () => {
    const titles = KNOWLEDGE_CORPUS.map((c) => c.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('cites a source for every chunk, so claims stay traceable', () => {
    for (const chunk of KNOWLEDGE_CORPUS) {
      expect(chunk.source.length).toBeGreaterThan(5);
      expect(chunk.content.length).toBeGreaterThan(80);
    }
  });

  it('uses ASCII only, per project convention', () => {
    for (const chunk of KNOWLEDGE_CORPUS) {
      // eslint-disable-next-line no-control-regex
      expect(`${chunk.title}${chunk.content}${chunk.source}`).toMatch(/^[\x00-\x7F]*$/);
    }
  });

  it('contains no user-specific data - RAG is for general knowledge only', () => {
    // Guards the scope boundary. Note this targets IDENTIFIERS and STORED
    // VALUES, not second-person prose: "does not undo your progress" is generic
    // coaching language, whereas an email, a cuid, or a concrete logged weight
    // would mean personal data had leaked into the embedded corpus.
    const identifiers = [
      /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, // email address
      /\bc[a-z0-9]{24}\b/i, // prisma cuid
      /\buser[_-]?id\b/i,
      /\bweighs \d+/i, // a specific person's logged weight
      /\bon \d{4}-\d{2}-\d{2}\b/, // a specific dated entry
    ];
    for (const chunk of KNOWLEDGE_CORPUS) {
      const text = `${chunk.title} ${chunk.content} ${chunk.source}`;
      for (const pattern of identifiers) {
        expect(text, `${chunk.title} matched ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('covers every knowledge category', () => {
    const categories = new Set(KNOWLEDGE_CORPUS.map((c) => c.category));
    expect(categories).toEqual(
      new Set([
        'TRAINING',
        'NUTRITION',
        'RECOVERY',
        'SUPPLEMENTATION',
        'INJURY_PREVENTION',
        'MYTH_BUSTING',
      ]),
    );
  });

  it('keeps chunks self-contained - no references to neighbouring chunks', () => {
    // Chunks are retrieved individually, so cross-references would dangle.
    for (const chunk of KNOWLEDGE_CORPUS) {
      expect(chunk.content).not.toMatch(/\bas (mentioned|described) (above|below|earlier)\b/i);
    }
  });

  it('keeps chunks short enough that several fit in context together', () => {
    for (const chunk of KNOWLEDGE_CORPUS) {
      expect(chunk.content.length).toBeLessThan(700);
    }
  });

  it('routes medical red flags to a doctor rather than self-treatment', () => {
    const injury = KNOWLEDGE_CORPUS.filter((c) => c.category === 'INJURY_PREVENTION');
    expect(injury.length).toBeGreaterThan(0);
    for (const chunk of injury) {
      expect(chunk.content).toMatch(/doctor|physiotherapist|medical/i);
    }
  });
});
