import type { DietPlanDto, DietPlanResponse } from '@fitness/shared';
import { ConflictError } from '../../lib/errors.js';
import { profileRepository } from '../profile/profile.repository.js';
import { assessmentService } from '../assessment/assessment.service.js';
import { nutritionRepository } from '../nutrition/nutrition.repository.js';
import { dietRepository, type DietPlanWithRelations } from './diet.repository.js';
import { composeDietPlan, type StapleFood } from './diet-composer.js';

function toStaples(
  items: Awaited<ReturnType<typeof nutritionRepository.findAll>>,
): StapleFood[] {
  return items.map((n) => ({
    id: n.id,
    name: n.name,
    isVegetarian: n.isVegetarian,
    caloriesPer100g: n.caloriesPer100g,
    proteinPer100g: n.proteinPer100g,
    carbsPer100g: n.carbsPer100g,
    fatPer100g: n.fatPer100g,
    costPer100gInr: Number(n.costPer100gInr),
  }));
}

function toDto(plan: DietPlanWithRelations): DietPlanDto {
  const meals = plan.meals.map((m) => ({
    id: m.id,
    type: m.type,
    name: m.name,
    order: m.order,
    totalCalories: m.totalCalories,
    totalProteinG: m.totalProteinG,
    totalCarbsG: m.totalCarbsG,
    totalFatG: m.totalFatG,
    estimatedCostInr: Number(m.estimatedCostInr),
    items: m.items.map((it) => {
      // Derive item macros from the referenced staple — fully traceable.
      const f = it.quantityGrams / 100;
      const n = it.nutritionItem;
      return {
        id: it.id,
        name: n.name.replace(/\s*\(.*\)\s*/, '').trim(),
        quantityGrams: it.quantityGrams,
        calories: Math.round(n.caloriesPer100g * f),
        proteinG: Math.round(n.proteinPer100g * f),
        carbsG: Math.round(n.carbsPer100g * f),
        fatG: Math.round(n.fatPer100g * f),
        costInr: Math.round(Number(n.costPer100gInr) * f * 100) / 100,
      };
    }),
  }));

  const sum = (pick: (m: (typeof meals)[number]) => number) =>
    meals.reduce((acc, m) => acc + pick(m), 0);

  return {
    id: plan.id,
    userId: plan.userId,
    name: plan.name,
    isActive: plan.isActive,
    createdAt: plan.createdAt.toISOString(),
    targetCalories: plan.targetCalories,
    targetProteinG: plan.targetProteinG,
    targetCarbsG: plan.targetCarbsG,
    targetFatG: plan.targetFatG,
    totalCalories: sum((m) => m.totalCalories),
    totalProteinG: sum((m) => m.totalProteinG),
    totalCarbsG: sum((m) => m.totalCarbsG),
    totalFatG: sum((m) => m.totalFatG),
    estimatedDailyCostInr: Number(plan.estimatedDailyCostInr),
    meals,
  };
}

export const dietService = {
  async generate(userId: string): Promise<DietPlanResponse> {
    // These three reads are independent, so they run concurrently: issuing them
    // in sequence cost three round trips where one suffices. Errors still
    // surface in a sensible order because they are checked below.
    const [profile, assessment, nutritionItems] = await Promise.all([
      profileRepository.getByUserId(userId),
      // Throws NotFound with a clear message if no assessment exists yet.
      assessmentService.requireLatest(userId),
      nutritionRepository.findAll(),
    ]);

    if (!profile) {
      throw new ConflictError('Complete your profile before generating a diet plan');
    }

    const staples = toStaples(nutritionItems);
    const composed = composeDietPlan({
      targetCalories: assessment.dailyCalories,
      foodPreference: profile.foodPreference,
      staples,
    });

    const budget = Number(profile.budgetPerDayInr);
    const name = `${profile.foodPreference} plan · ${Math.round(assessment.dailyCalories)} kcal`;
    const saved = await dietRepository.replaceActive(
      userId,
      name,
      {
        calories: assessment.dailyCalories,
        proteinG: assessment.proteinTargetG,
        carbsG: assessment.carbTargetG,
        fatG: assessment.fatTargetG,
      },
      composed,
    );

    const dto = toDto(saved);
    return { plan: dto, budgetPerDayInr: budget, withinBudget: dto.estimatedDailyCostInr <= budget };
  },

  async getActive(userId: string): Promise<DietPlanResponse> {
    const [plan, profile] = await Promise.all([
      dietRepository.findActive(userId),
      profileRepository.getByUserId(userId),
    ]);
    const budget = profile ? Number(profile.budgetPerDayInr) : null;
    if (!plan) {
      return { plan: null, budgetPerDayInr: budget, withinBudget: true };
    }
    const dto = toDto(plan);
    return {
      plan: dto,
      budgetPerDayInr: budget,
      withinBudget: budget === null ? true : dto.estimatedDailyCostInr <= budget,
    };
  },
};
