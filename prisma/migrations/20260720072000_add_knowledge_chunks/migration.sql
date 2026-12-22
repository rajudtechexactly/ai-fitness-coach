-- Milestone 17: pgvector integration.
-- Written by hand rather than generated: the `vector` extension was installed
-- on the server ahead of time, which Prisma sees as drift and would "fix" by
-- resetting the database. IF NOT EXISTS makes this safe to apply either way.
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "KnowledgeCategory" AS ENUM ('TRAINING', 'NUTRITION', 'RECOVERY', 'SUPPLEMENTATION', 'INJURY_PREVENTION', 'MYTH_BUSTING');

-- CreateTable
CREATE TABLE "knowledge_chunks" (
    "id" TEXT NOT NULL,
    "category" "KnowledgeCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "embeddingModel" TEXT NOT NULL,
    "embedding" vector(768),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "knowledge_chunks_category_idx" ON "knowledge_chunks"("category");

-- Approximate-nearest-neighbour index. HNSW over IVFFlat: it builds without
-- needing representative data present first and holds recall as the corpus
-- grows. Cosine ops because text embeddings are normalised.
CREATE INDEX "knowledge_chunks_embedding_idx" ON "knowledge_chunks" USING hnsw ("embedding" vector_cosine_ops);
