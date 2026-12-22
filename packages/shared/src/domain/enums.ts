/**
 * Domain enums — the single source of truth shared by frontend and backend.
 * These MUST stay in sync with the enums declared in prisma/schema.prisma.
 * Declared as `const` objects (not TS `enum`) so they are tree-shakeable and
 * usable both as runtime values and as types.
 */

export const Gender = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
} as const;
export type Gender = (typeof Gender)[keyof typeof Gender];

export const Goal = {
  FAT_LOSS: 'FAT_LOSS',
  MUSCLE_GAIN: 'MUSCLE_GAIN',
  RECOMPOSITION: 'RECOMPOSITION',
  MAINTENANCE: 'MAINTENANCE',
} as const;
export type Goal = (typeof Goal)[keyof typeof Goal];

export const GymExperience = {
  BEGINNER: 'BEGINNER',
  INTERMEDIATE: 'INTERMEDIATE',
  ADVANCED: 'ADVANCED',
} as const;
export type GymExperience = (typeof GymExperience)[keyof typeof GymExperience];

export const FoodPreference = {
  VEG: 'VEG',
  NONVEG: 'NONVEG',
  EGGETARIAN: 'EGGETARIAN',
  VEGAN: 'VEGAN',
} as const;
export type FoodPreference = (typeof FoodPreference)[keyof typeof FoodPreference];

export const ActivityLevel = {
  SEDENTARY: 'SEDENTARY',
  LIGHT: 'LIGHT',
  MODERATE: 'MODERATE',
  ACTIVE: 'ACTIVE',
  VERY_ACTIVE: 'VERY_ACTIVE',
} as const;
export type ActivityLevel = (typeof ActivityLevel)[keyof typeof ActivityLevel];

export const DayOfWeek = {
  MONDAY: 'MONDAY',
  TUESDAY: 'TUESDAY',
  WEDNESDAY: 'WEDNESDAY',
  THURSDAY: 'THURSDAY',
  FRIDAY: 'FRIDAY',
  SATURDAY: 'SATURDAY',
  SUNDAY: 'SUNDAY',
} as const;
export type DayOfWeek = (typeof DayOfWeek)[keyof typeof DayOfWeek];

export const WorkoutType = {
  PUSH: 'PUSH',
  PULL: 'PULL',
  LEGS: 'LEGS',
  UPPER: 'UPPER',
  LOWER: 'LOWER',
  FULL_BODY: 'FULL_BODY',
  CARDIO: 'CARDIO',
  REST: 'REST',
} as const;
export type WorkoutType = (typeof WorkoutType)[keyof typeof WorkoutType];

/**
 * Where an exercise sits in a session. Warm-up is dynamic stretching and
 * movement prep; cool-down is static stretching, which is only appropriate
 * AFTER training - static stretching beforehand slightly reduces strength.
 */
export const ExercisePhase = {
  WARMUP: 'WARMUP',
  MAIN: 'MAIN',
  COOLDOWN: 'COOLDOWN',
} as const;
export type ExercisePhase = (typeof ExercisePhase)[keyof typeof ExercisePhase];

export const MealType = {
  BREAKFAST: 'BREAKFAST',
  LUNCH: 'LUNCH',
  DINNER: 'DINNER',
  SNACK: 'SNACK',
} as const;
export type MealType = (typeof MealType)[keyof typeof MealType];

export const FoodCategory = {
  GRAIN: 'GRAIN',
  PROTEIN: 'PROTEIN',
  DAIRY: 'DAIRY',
  LEGUME: 'LEGUME',
  VEGETABLE: 'VEGETABLE',
  FRUIT: 'FRUIT',
  FAT: 'FAT',
  OTHER: 'OTHER',
} as const;
export type FoodCategory = (typeof FoodCategory)[keyof typeof FoodCategory];

export const LlmProviderName = {
  GEMINI: 'gemini',
  OPENAI: 'openai',
  CLAUDE: 'claude',
  OLLAMA: 'ollama',
} as const;
export type LlmProviderName = (typeof LlmProviderName)[keyof typeof LlmProviderName];
