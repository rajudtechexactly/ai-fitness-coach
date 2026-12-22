import { Prisma, type KnowledgeCategory } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { distanceToSimilarity, similarityToMaxDistance, toVectorLiteral } from './vector.js';

/**
 * The ONLY place that touches the pgvector column.
 *
 * Prisma cannot read, write, or query an Unsupported() column, so vector I/O is
 * raw SQL. Containing it here means services and the RAG layer stay ORM-shaped
 * and no raw SQL leaks upward.
 *
 * Every query is parameterised via Prisma.sql tagged templates - values are
 * never string-concatenated into SQL.
 */

export interface KnowledgeChunkInput {
  category: KnowledgeCategory;
  title: string;
  content: string;
  source: string;
}

export interface RetrievedChunk {
  id: string;
  category: KnowledgeCategory;
  title: string;
  content: string;
  source: string;
  /** Cosine similarity in [0,1]; 1 is identical. Derived from pgvector's distance. */
  similarity: number;
}

export const knowledgeRepository = {
  /**
   * Replace the entire corpus in one transaction. The knowledge base is curated
   * and versioned as a whole, so re-ingesting is all-or-nothing: a half-written
   * corpus would silently return partial results with no error anywhere.
   */
  async replaceAll(
    chunks: Array<KnowledgeChunkInput & { embedding: number[] }>,
    embeddingModel: string,
  ): Promise<number> {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`DELETE FROM "knowledge_chunks"`;
      let inserted = 0;
      for (const chunk of chunks) {
        const literal = toVectorLiteral(chunk.embedding);
        await tx.$executeRaw`
          INSERT INTO "knowledge_chunks"
            ("id", "category", "title", "content", "source", "embeddingModel", "embedding", "createdAt", "updatedAt")
          VALUES (
            gen_random_uuid()::text,
            ${chunk.category}::"KnowledgeCategory",
            ${chunk.title},
            ${chunk.content},
            ${chunk.source},
            ${embeddingModel},
            ${literal}::vector,
            NOW(),
            NOW()
          )`;
        inserted += 1;
      }
      return inserted;
    });
  },

  /**
   * Nearest-neighbour search. `<=>` is pgvector's cosine DISTANCE (0 = identical),
   * so similarity is 1 - distance. Ordering by the raw operator is what lets the
   * HNSW index be used; computing similarity in SQL and ordering by that would
   * not be index-eligible.
   */
  async search(
    queryEmbedding: number[],
    limit: number,
    minSimilarity: number,
    category?: KnowledgeCategory,
  ): Promise<RetrievedChunk[]> {
    const literal = toVectorLiteral(queryEmbedding);
    const maxDistance = similarityToMaxDistance(minSimilarity);

    const categoryFilter = category
      ? Prisma.sql`AND "category" = ${category}::"KnowledgeCategory"`
      : Prisma.empty;

    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        category: KnowledgeCategory;
        title: string;
        content: string;
        source: string;
        distance: number;
      }>
    >`
      SELECT "id", "category", "title", "content", "source",
             ("embedding" <=> ${literal}::vector) AS "distance"
      FROM "knowledge_chunks"
      WHERE "embedding" IS NOT NULL
        AND ("embedding" <=> ${literal}::vector) <= ${maxDistance}
        ${categoryFilter}
      ORDER BY "embedding" <=> ${literal}::vector
      LIMIT ${limit}
    `;

    return rows.map((r) => ({
      id: r.id,
      category: r.category,
      title: r.title,
      content: r.content,
      source: r.source,
      similarity: distanceToSimilarity(r.distance),
    }));
  },

  async stats(): Promise<{ count: number; embeddingModels: string[] }> {
    const rows = await prisma.$queryRaw<Array<{ embeddingModel: string; count: bigint }>>`
      SELECT "embeddingModel", COUNT(*) AS "count"
      FROM "knowledge_chunks"
      GROUP BY "embeddingModel"
    `;
    return {
      count: rows.reduce((sum, r) => sum + Number(r.count), 0),
      embeddingModels: rows.map((r) => r.embeddingModel),
    };
  },

  async count(): Promise<number> {
    return prisma.knowledgeChunk.count();
  },
};
