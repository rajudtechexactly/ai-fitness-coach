import { FoodPreference, MealType } from '@fitness/shared';
import { MEAL_DISTRIBUTION, templatesFor, type MealTemplate } from './meal-templates.js';

/**
 * Pure diet composition. Given macro targets, a food preference and the trusted
 * staple table, it scales curated meal templates to hit each meal's calorie
 * share. Every number is derived from staple data — nothing is invented.
 *
 * Known limitation (v1): uniform per-meal scaling ties protein to calories
 * rather than optimising both independently. Templates are protein-dense so it
 * lands close; precise dual-target optimisation is a Phase-3 enhancement.
 */

export interface StapleFood {
  id: string;
  name: string;
  isVegetarian: boolean;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  costPer100gInr: number;
}

export interface ComposedItem {
  nutritionItemId: string;
  name: string;
  quantityGrams: number;
}

export interface ComposedMeal {
  type: MealType;
  name: string;
  order: number;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  estimatedCostInr: number;
  items: ComposedItem[];
}

export interface ComposedPlan {
  meals: ComposedMeal[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  estimatedDailyCostInr: number;
}

export interface ComposeInput {
  targetCalories: number;
  foodPreference: FoodPreference;
  staples: StapleFood[];
}

const round = (n: number): number => Math.round(n);
const round2 = (n: number): number => Math.round(n * 100) / 100;
const roundGrams = (n: number): number => Math.max(5, Math.round(n / 5) * 5);

/** Strip the parenthetical qualifier for a cleaner display name. */
function shortName(name: string): string {
  return name.replace(/\s*\(.*\)\s*/, '').trim();
}

function macrosForGrams(food: StapleFood, grams: number) {
  const f = grams / 100;
  return {
    calories: food.caloriesPer100g * f,
    proteinG: food.proteinPer100g * f,
    carbsG: food.carbsPer100g * f,
    fatG: food.fatPer100g * f,
    costInr: food.costPer100gInr * f,
  };
}

function composeMeal(
  template: MealTemplate,
  order: number,
  mealCalorieTarget: number,
  byName: Map<string, StapleFood>,
): ComposedMeal {
  // Base calories at template gram amounts.
  const baseCalories = template.items.reduce((sum, it) => {
    const food = byName.get(it.name);
    if (!food) throw new Error(`Nutrition staple not found: "${it.name}"`);
    return sum + (food.caloriesPer100g * it.baseGrams) / 100;
  }, 0);

  const scale = baseCalories > 0 ? mealCalorieTarget / baseCalories : 1;

  let cal = 0,
    protein = 0,
    carbs = 0,
    fat = 0,
    cost = 0;

  const items: ComposedItem[] = template.items.map((it) => {
    const food = byName.get(it.name)!;
    const grams = roundGrams(it.baseGrams * scale);
    const m = macrosForGrams(food, grams);
    cal += m.calories;
    protein += m.proteinG;
    carbs += m.carbsG;
    fat += m.fatG;
    cost += m.costInr;
    return { nutritionItemId: food.id, name: shortName(food.name), quantityGrams: grams };
  });

  // The two or three most substantial items name the meal.
  const mealName = template.items
    .slice(0, 3)
    .map((it) => shortName(byName.get(it.name)!.name))
    .join(' + ');

  return {
    type: template.type,
    name: mealName,
    order,
    totalCalories: round(cal),
    totalProteinG: round(protein),
    totalCarbsG: round(carbs),
    totalFatG: round(fat),
    estimatedCostInr: round2(cost),
    items,
  };
}

export function composeDietPlan(input: ComposeInput): ComposedPlan {
  const byName = new Map(input.staples.map((s) => [s.name, s]));
  const templates = templatesFor(input.foodPreference);

  const meals = templates.map((tpl, i) =>
    composeMeal(tpl, i + 1, input.targetCalories * MEAL_DISTRIBUTION[tpl.type], byName),
  );

  const totals = meals.reduce(
    (acc, m) => ({
      cal: acc.cal + m.totalCalories,
      protein: acc.protein + m.totalProteinG,
      carbs: acc.carbs + m.totalCarbsG,
      fat: acc.fat + m.totalFatG,
      cost: acc.cost + m.estimatedCostInr,
    }),
    { cal: 0, protein: 0, carbs: 0, fat: 0, cost: 0 },
  );

  return {
    meals,
    totalCalories: totals.cal,
    totalProteinG: totals.protein,
    totalCarbsG: totals.carbs,
    totalFatG: totals.fat,
    estimatedDailyCostInr: round2(totals.cost),
  };
}
