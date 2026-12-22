import type { NutritionItem } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const nutritionRepository = {
  findAll(): Promise<NutritionItem[]> {
    return prisma.nutritionItem.findMany({ orderBy: { name: 'asc' } });
  },
};
