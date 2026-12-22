import { describe, expect, it } from 'vitest';
import { FoodPreference } from '@fitness/shared';
import { composeDietPlan, type StapleFood } from './diet-composer.js';

// Mirror of the seeded staples (subset needed by the templates) with fake ids.
const STAPLES: StapleFood[] = [
  { name: 'Cooked Rice', isVegetarian: true, caloriesPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, costPer100gInr: 4 },
  { name: 'Roti (Whole Wheat)', isVegetarian: true, caloriesPer100g: 264, proteinPer100g: 9, carbsPer100g: 50, fatPer100g: 4, costPer100gInr: 5 },
  { name: 'Oats', isVegetarian: true, caloriesPer100g: 389, proteinPer100g: 17, carbsPer100g: 66, fatPer100g: 7, costPer100gInr: 15 },
  { name: 'Masoor Dal (Cooked)', isVegetarian: true, caloriesPer100g: 116, proteinPer100g: 9, carbsPer100g: 20, fatPer100g: 0.4, costPer100gInr: 8 },
  { name: 'Chana (Boiled)', isVegetarian: true, caloriesPer100g: 164, proteinPer100g: 9, carbsPer100g: 27, fatPer100g: 2.6, costPer100gInr: 12 },
  { name: 'Soybean (Boiled)', isVegetarian: true, caloriesPer100g: 173, proteinPer100g: 17, carbsPer100g: 10, fatPer100g: 9, costPer100gInr: 10 },
  { name: 'Soya Chunks (Dry)', isVegetarian: true, caloriesPer100g: 345, proteinPer100g: 52, carbsPer100g: 33, fatPer100g: 0.5, costPer100gInr: 20 },
  { name: 'Egg (Whole)', isVegetarian: false, caloriesPer100g: 155, proteinPer100g: 13, carbsPer100g: 1.1, fatPer100g: 11, costPer100gInr: 12 },
  { name: 'Chicken Breast', isVegetarian: false, caloriesPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, costPer100gInr: 25 },
  { name: 'Rohu Fish', isVegetarian: false, caloriesPer100g: 97, proteinPer100g: 17, carbsPer100g: 0, fatPer100g: 3, costPer100gInr: 30 },
  { name: 'Paneer', isVegetarian: true, caloriesPer100g: 265, proteinPer100g: 18, carbsPer100g: 1.2, fatPer100g: 21, costPer100gInr: 40 },
  { name: 'Milk (Full Cream)', isVegetarian: true, caloriesPer100g: 61, proteinPer100g: 3.2, carbsPer100g: 4.8, fatPer100g: 3.3, costPer100gInr: 6 },
  { name: 'Curd (Dahi)', isVegetarian: true, caloriesPer100g: 60, proteinPer100g: 3.5, carbsPer100g: 4.7, fatPer100g: 3.3, costPer100gInr: 6 },
  { name: 'Banana', isVegetarian: true, caloriesPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 23, fatPer100g: 0.3, costPer100gInr: 6 },
  { name: 'Seasonal Vegetables', isVegetarian: true, caloriesPer100g: 40, proteinPer100g: 2, carbsPer100g: 7, fatPer100g: 0.4, costPer100gInr: 8 },
  { name: 'Peanuts', isVegetarian: true, caloriesPer100g: 567, proteinPer100g: 26, carbsPer100g: 16, fatPer100g: 49, costPer100gInr: 15 },
  { name: 'Mustard Oil', isVegetarian: true, caloriesPer100g: 884, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 100, costPer100gInr: 12 },
].map((s, i) => ({ id: `stap_${i}`, ...s }));

const byId = new Map(STAPLES.map((s) => [s.id, s]));
const TARGET = 2801;

describe('composeDietPlan', () => {
  const plan = composeDietPlan({
    targetCalories: TARGET,
    foodPreference: FoodPreference.NONVEG,
    staples: STAPLES,
  });

  it('produces four meals: breakfast, lunch, dinner, snack', () => {
    expect(plan.meals.map((m) => m.type)).toEqual(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']);
  });

  it('total calories land within 8% of target', () => {
    const diff = Math.abs(plan.totalCalories - TARGET) / TARGET;
    expect(diff).toBeLessThan(0.08);
  });

  it('protein is substantial (within a sane band of a 160g target)', () => {
    expect(plan.totalProteinG).toBeGreaterThan(120);
    expect(plan.totalProteinG).toBeLessThan(220);
  });

  it('every item references a real staple id (traceable, never invented)', () => {
    for (const meal of plan.meals) {
      for (const item of meal.items) {
        expect(byId.has(item.nutritionItemId)).toBe(true);
        expect(item.quantityGrams).toBeGreaterThan(0);
      }
    }
  });

  it('meal totals equal the sum of their item macros (within rounding)', () => {
    for (const meal of plan.meals) {
      const summed = meal.items.reduce((acc, it) => {
        const f = byId.get(it.nutritionItemId)!;
        return acc + (f.caloriesPer100g * it.quantityGrams) / 100;
      }, 0);
      expect(Math.abs(summed - meal.totalCalories)).toBeLessThan(2);
    }
  });

  it('estimated cost is positive and reasonable', () => {
    expect(plan.estimatedDailyCostInr).toBeGreaterThan(0);
    expect(plan.estimatedDailyCostInr).toBeLessThan(1000);
  });

  it('VEG plan uses only vegetarian staples', () => {
    const veg = composeDietPlan({ targetCalories: TARGET, foodPreference: FoodPreference.VEG, staples: STAPLES });
    for (const meal of veg.meals)
      for (const item of meal.items)
        expect(byId.get(item.nutritionItemId)!.isVegetarian).toBe(true);
  });

  it('VEGAN plan excludes dairy and animal products', () => {
    const vegan = composeDietPlan({ targetCalories: TARGET, foodPreference: FoodPreference.VEGAN, staples: STAPLES });
    const banned = new Set(['Paneer', 'Milk (Full Cream)', 'Curd (Dahi)', 'Egg (Whole)', 'Chicken Breast', 'Rohu Fish']);
    for (const meal of vegan.meals)
      for (const item of meal.items)
        expect(banned.has(byId.get(item.nutritionItemId)!.name)).toBe(false);
  });

  it('throws a clear error if a staple is missing', () => {
    expect(() =>
      composeDietPlan({ targetCalories: TARGET, foodPreference: FoodPreference.NONVEG, staples: [] }),
    ).toThrow(/staple not found/i);
  });
});
