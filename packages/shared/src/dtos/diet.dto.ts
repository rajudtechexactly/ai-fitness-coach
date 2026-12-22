import type { MealType } from '../domain/enums.js';

export interface DietItemDto {
  id: string;
  name: string;
  quantityGrams: number;
  // Derived from the referenced NutritionItem — traceable, never invented.
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  costInr: number;
}

export interface MealDto {
  id: string;
  type: MealType;
  name: string;
  order: number;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  estimatedCostInr: number;
  items: DietItemDto[];
}

export interface DietPlanDto {
  id: string;
  userId: string;
  name: string;
  isActive: boolean;
  createdAt: string;

  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;

  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  estimatedDailyCostInr: number;

  meals: MealDto[];
}

export interface DietPlanResponse {
  plan: DietPlanDto | null;
  budgetPerDayInr: number | null;
  withinBudget: boolean;
}
