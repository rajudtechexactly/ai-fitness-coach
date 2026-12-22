import { FoodPreference, MealType } from '@fitness/shared';

/**
 * Curated Bengali meal templates per food preference. Each item names a staple
 * (must exist in the NutritionItem table) and a base gram amount; the composer
 * scales these to hit each meal's calorie share. Only affordable staples are used.
 */
export interface TemplateItem {
  name: string;
  baseGrams: number;
}

export interface MealTemplate {
  type: MealType;
  items: TemplateItem[];
}

/** Fraction of daily calories per meal (sums to 1). */
export const MEAL_DISTRIBUTION: Record<MealType, number> = {
  BREAKFAST: 0.25,
  LUNCH: 0.35,
  DINNER: 0.3,
  SNACK: 0.1,
};

const NONVEG: MealTemplate[] = [
  { type: MealType.BREAKFAST, items: [
    { name: 'Oats', baseGrams: 60 }, { name: 'Milk (Full Cream)', baseGrams: 200 },
    { name: 'Banana', baseGrams: 100 }, { name: 'Egg (Whole)', baseGrams: 100 },
  ] },
  { type: MealType.LUNCH, items: [
    { name: 'Cooked Rice', baseGrams: 200 }, { name: 'Masoor Dal (Cooked)', baseGrams: 150 },
    { name: 'Chicken Breast', baseGrams: 150 }, { name: 'Seasonal Vegetables', baseGrams: 150 },
    { name: 'Mustard Oil', baseGrams: 10 },
  ] },
  { type: MealType.DINNER, items: [
    { name: 'Roti (Whole Wheat)', baseGrams: 120 }, { name: 'Rohu Fish', baseGrams: 150 },
    { name: 'Seasonal Vegetables', baseGrams: 150 }, { name: 'Curd (Dahi)', baseGrams: 100 },
    { name: 'Mustard Oil', baseGrams: 5 },
  ] },
  { type: MealType.SNACK, items: [
    { name: 'Curd (Dahi)', baseGrams: 100 }, { name: 'Peanuts', baseGrams: 30 },
  ] },
];

const EGGETARIAN: MealTemplate[] = [
  { type: MealType.BREAKFAST, items: [
    { name: 'Oats', baseGrams: 60 }, { name: 'Milk (Full Cream)', baseGrams: 200 },
    { name: 'Banana', baseGrams: 100 }, { name: 'Egg (Whole)', baseGrams: 100 },
  ] },
  { type: MealType.LUNCH, items: [
    { name: 'Cooked Rice', baseGrams: 200 }, { name: 'Masoor Dal (Cooked)', baseGrams: 150 },
    { name: 'Paneer', baseGrams: 120 }, { name: 'Seasonal Vegetables', baseGrams: 150 },
    { name: 'Mustard Oil', baseGrams: 10 },
  ] },
  { type: MealType.DINNER, items: [
    { name: 'Roti (Whole Wheat)', baseGrams: 120 }, { name: 'Egg (Whole)', baseGrams: 150 },
    { name: 'Seasonal Vegetables', baseGrams: 150 }, { name: 'Curd (Dahi)', baseGrams: 100 },
    { name: 'Mustard Oil', baseGrams: 5 },
  ] },
  { type: MealType.SNACK, items: [
    { name: 'Curd (Dahi)', baseGrams: 100 }, { name: 'Peanuts', baseGrams: 30 },
  ] },
];

const VEG: MealTemplate[] = [
  { type: MealType.BREAKFAST, items: [
    { name: 'Oats', baseGrams: 60 }, { name: 'Milk (Full Cream)', baseGrams: 200 },
    { name: 'Banana', baseGrams: 100 }, { name: 'Peanuts', baseGrams: 20 },
  ] },
  { type: MealType.LUNCH, items: [
    { name: 'Cooked Rice', baseGrams: 200 }, { name: 'Masoor Dal (Cooked)', baseGrams: 150 },
    { name: 'Paneer', baseGrams: 120 }, { name: 'Seasonal Vegetables', baseGrams: 150 },
    { name: 'Mustard Oil', baseGrams: 10 },
  ] },
  { type: MealType.DINNER, items: [
    { name: 'Roti (Whole Wheat)', baseGrams: 120 }, { name: 'Chana (Boiled)', baseGrams: 150 },
    { name: 'Paneer', baseGrams: 60 }, { name: 'Seasonal Vegetables', baseGrams: 150 },
    { name: 'Mustard Oil', baseGrams: 5 },
  ] },
  { type: MealType.SNACK, items: [
    { name: 'Curd (Dahi)', baseGrams: 150 }, { name: 'Peanuts', baseGrams: 20 },
  ] },
];

const VEGAN: MealTemplate[] = [
  { type: MealType.BREAKFAST, items: [
    { name: 'Oats', baseGrams: 70 }, { name: 'Banana', baseGrams: 120 },
    { name: 'Peanuts', baseGrams: 30 },
  ] },
  { type: MealType.LUNCH, items: [
    { name: 'Cooked Rice', baseGrams: 200 }, { name: 'Masoor Dal (Cooked)', baseGrams: 150 },
    { name: 'Soya Chunks (Dry)', baseGrams: 50 }, { name: 'Seasonal Vegetables', baseGrams: 150 },
    { name: 'Mustard Oil', baseGrams: 10 },
  ] },
  { type: MealType.DINNER, items: [
    { name: 'Roti (Whole Wheat)', baseGrams: 120 }, { name: 'Chana (Boiled)', baseGrams: 200 },
    { name: 'Seasonal Vegetables', baseGrams: 150 }, { name: 'Mustard Oil', baseGrams: 10 },
  ] },
  { type: MealType.SNACK, items: [
    { name: 'Soybean (Boiled)', baseGrams: 150 }, { name: 'Banana', baseGrams: 100 },
  ] },
];

export function templatesFor(pref: FoodPreference): MealTemplate[] {
  switch (pref) {
    case FoodPreference.NONVEG:
      return NONVEG;
    case FoodPreference.EGGETARIAN:
      return EGGETARIAN;
    case FoodPreference.VEGAN:
      return VEGAN;
    case FoodPreference.VEG:
    default:
      return VEG;
  }
}
