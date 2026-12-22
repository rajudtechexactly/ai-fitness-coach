import { EMBEDDING_DIMENSIONS } from '../../ai/embeddings/index.js';

/**
 * Pure vector helpers, split out from the repository so they can be unit-tested
 * without a database - the same "pure core" pattern used elsewhere in the app.
 */

/**
 * Render a vector in pgvector's text input format: '[0.1,0.2,...]'.
 *
 * This value is interpolated into SQL via a parameterised tagged template, but
 * we still validate strictly here: length must match the column, and every
 * element must be a finite number. That makes it structurally impossible for
 * anything but numerics to reach the query.
 */
export function toVectorLiteral(
  vector: number[],
  expectedDimensions: number = EMBEDDING_DIMENSIONS,
): string {
  if (!Array.isArray(vector)) throw new Error('Embedding must be an array.');
  if (vector.length !== expectedDimensions) {
    throw new Error(
      `Expected ${expectedDimensions}-dimension embedding, received ${vector.length}.`,
    );
  }
  for (const value of vector) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error('Embedding contains a non-finite value.');
    }
  }
  return `[${vector.join(',')}]`;
}

/**
 * pgvector's `<=>` returns cosine DISTANCE (0 = identical). Callers reason in
 * terms of similarity, so convert once, here, rather than at each call site.
 */
export function distanceToSimilarity(distance: number): number {
  return Number((1 - distance).toFixed(4));
}

/** Similarity threshold -> the max distance to pass to SQL. */
export function similarityToMaxDistance(minSimilarity: number): number {
  return 1 - minSimilarity;
}
