-- DropIndex
DROP INDEX "knowledge_chunks_embedding_idx";

-- AlterTable
ALTER TABLE "weekly_reviews" ADD COLUMN     "generatedBy" TEXT NOT NULL DEFAULT 'RULES',
ADD COLUMN     "promptVersion" INTEGER;
