-- CreateEnum
CREATE TYPE "ExercisePhase" AS ENUM ('WARMUP', 'MAIN', 'COOLDOWN');

-- DropIndex
DROP INDEX "exercises_workoutId_order_idx";

-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "phase" "ExercisePhase" NOT NULL DEFAULT 'MAIN';

-- AlterTable
ALTER TABLE "workout_plans" ADD COLUMN     "isCustomized" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "exercises_workoutId_phase_order_idx" ON "exercises"("workoutId", "phase", "order");
