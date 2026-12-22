/**
 * The trusted nutrition staple table.
 *
 * These are the ONLY foods the diet planner may compose meals from (per the
 * Milestone-1 decision). Values are approximate per-100g edible portion, chosen
 * for affordable Indian/Bengali staples. Cost is approximate INR per 100g and
 * should be reviewed against local prices before production.
 *
 * Extracted from seed.ts so the integration tests seed from exactly the same
 * source as a real deployment - a test fixture that drifted from the real seed
 * would test a diet planner that does not exist in production.
 */
import type { FoodCategory } from '@prisma/client';

export interface StapleSeed {
  name: string;
  category: FoodCategory;
  isVegetarian: boolean;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  costPer100gInr: number;
}

export const NUTRITION_SEED: StapleSeed[] = [
  // Grains
  { name: 'Cooked Rice',        category: 'GRAIN',     isVegetarian: true,  caloriesPer100g: 130, proteinPer100g: 2.7,  carbsPer100g: 28,   fatPer100g: 0.3,  costPer100gInr: 4 },
  { name: 'Roti (Whole Wheat)', category: 'GRAIN',     isVegetarian: true,  caloriesPer100g: 264, proteinPer100g: 9,    carbsPer100g: 50,   fatPer100g: 4,    costPer100gInr: 5 },
  { name: 'Oats',               category: 'GRAIN',     isVegetarian: true,  caloriesPer100g: 389, proteinPer100g: 17,   carbsPer100g: 66,   fatPer100g: 7,    costPer100gInr: 15 },

  // Legumes
  { name: 'Masoor Dal (Cooked)',category: 'LEGUME',    isVegetarian: true,  caloriesPer100g: 116, proteinPer100g: 9,    carbsPer100g: 20,   fatPer100g: 0.4,  costPer100gInr: 8 },
  { name: 'Chana (Boiled)',     category: 'LEGUME',    isVegetarian: true,  caloriesPer100g: 164, proteinPer100g: 9,    carbsPer100g: 27,   fatPer100g: 2.6,  costPer100gInr: 12 },
  { name: 'Soybean (Boiled)',   category: 'LEGUME',    isVegetarian: true,  caloriesPer100g: 173, proteinPer100g: 17,   carbsPer100g: 10,   fatPer100g: 9,    costPer100gInr: 10 },
  { name: 'Soya Chunks (Dry)',  category: 'PROTEIN',   isVegetarian: true,  caloriesPer100g: 345, proteinPer100g: 52,   carbsPer100g: 33,   fatPer100g: 0.5,  costPer100gInr: 20 },

  // Animal protein
  { name: 'Egg (Whole)',        category: 'PROTEIN',   isVegetarian: false, caloriesPer100g: 155, proteinPer100g: 13,   carbsPer100g: 1.1,  fatPer100g: 11,   costPer100gInr: 12 },
  { name: 'Chicken Breast',     category: 'PROTEIN',   isVegetarian: false, caloriesPer100g: 165, proteinPer100g: 31,   carbsPer100g: 0,    fatPer100g: 3.6,  costPer100gInr: 25 },
  { name: 'Rohu Fish',          category: 'PROTEIN',   isVegetarian: false, caloriesPer100g: 97,  proteinPer100g: 17,   carbsPer100g: 0,    fatPer100g: 3,    costPer100gInr: 30 },

  // Dairy
  { name: 'Paneer',             category: 'DAIRY',     isVegetarian: true,  caloriesPer100g: 265, proteinPer100g: 18,   carbsPer100g: 1.2,  fatPer100g: 21,   costPer100gInr: 40 },
  { name: 'Milk (Full Cream)',  category: 'DAIRY',     isVegetarian: true,  caloriesPer100g: 61,  proteinPer100g: 3.2,  carbsPer100g: 4.8,  fatPer100g: 3.3,  costPer100gInr: 6 },
  { name: 'Curd (Dahi)',        category: 'DAIRY',     isVegetarian: true,  caloriesPer100g: 60,  proteinPer100g: 3.5,  carbsPer100g: 4.7,  fatPer100g: 3.3,  costPer100gInr: 6 },

  // Fruit & veg
  { name: 'Banana',             category: 'FRUIT',     isVegetarian: true,  caloriesPer100g: 89,  proteinPer100g: 1.1,  carbsPer100g: 23,   fatPer100g: 0.3,  costPer100gInr: 6 },
  { name: 'Seasonal Vegetables',category: 'VEGETABLE', isVegetarian: true,  caloriesPer100g: 40,  proteinPer100g: 2,    carbsPer100g: 7,    fatPer100g: 0.4,  costPer100gInr: 8 },

  // Fats
  { name: 'Peanuts',            category: 'FAT',       isVegetarian: true,  caloriesPer100g: 567, proteinPer100g: 26,   carbsPer100g: 16,   fatPer100g: 49,   costPer100gInr: 15 },
  { name: 'Mustard Oil',        category: 'FAT',       isVegetarian: true,  caloriesPer100g: 884, proteinPer100g: 0,    carbsPer100g: 0,    fatPer100g: 100,  costPer100gInr: 12 },
];
