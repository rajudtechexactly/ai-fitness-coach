import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import type { ComposedPlan } from './diet-composer.js';

const planInclude = {
  meals: {
    orderBy: { order: 'asc' },
    include: { items: { include: { nutritionItem: true } } },
  },
} satisfies Prisma.DietPlanInclude;

export type DietPlanWithRelations = Prisma.DietPlanGetPayload<{ include: typeof planInclude }>;

export interface DietTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const dietRepository = {
  findActive(userId: string): Promise<DietPlanWithRelations | null> {
    return prisma.dietPlan.findFirst({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
      include: planInclude,
    });
  },

  /** Atomically deactivate any active plan and create the new one. */
  async replaceActive(
    userId: string,
    name: string,
    targets: DietTargets,
    composed: ComposedPlan,
  ): Promise<DietPlanWithRelations> {
    return prisma.$transaction(async (tx) => {
      await tx.dietPlan.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.dietPlan.create({
        data: {
          userId,
          name,
          isActive: true,
          targetCalories: targets.calories,
          targetProteinG: targets.proteinG,
          targetCarbsG: targets.carbsG,
          targetFatG: targets.fatG,
          estimatedDailyCostInr: composed.estimatedDailyCostInr,
          meals: {
            create: composed.meals.map((m) => ({
              type: m.type,
              name: m.name,
              order: m.order,
              totalCalories: m.totalCalories,
              totalProteinG: m.totalProteinG,
              totalCarbsG: m.totalCarbsG,
              totalFatG: m.totalFatG,
              estimatedCostInr: m.estimatedCostInr,
              items: {
                create: m.items.map((it) => ({
                  nutritionItemId: it.nutritionItemId,
                  quantityGrams: it.quantityGrams,
                })),
              },
            })),
          },
        },
        include: planInclude,
      });
    });
  },
};
