import type { ExplanationItem } from '@fitness/shared';
import type { AssessmentResult } from './fitness-math.js';

/**
 * Build plain-language explanations from the computed numbers.
 * Deterministic and offline — the LLM is NOT involved in the assessment.
 */
export function explainAssessment(r: AssessmentResult): ExplanationItem[] {
  return [
    {
      metric: 'BMI',
      value: `${r.bmi} (${r.bmiCategory})`,
      explanation:
        'Body Mass Index compares your weight to your height. It is a rough screen, not a body-fat measure - muscle and fat weigh differently, so we track waist and progress photos too.',
    },
    {
      metric: 'BMR',
      value: `${r.bmr} kcal/day`,
      explanation:
        'Basal Metabolic Rate is the energy your body burns at complete rest to keep you alive. You should almost never eat below this.',
    },
    {
      metric: 'TDEE',
      value: `${r.tdee} kcal/day`,
      explanation:
        'Total Daily Energy Expenditure is your BMR scaled by how active you are (based on your workout days). Eat at this level to maintain weight.',
    },
    {
      metric: 'Daily Calories',
      value: `${r.dailyCalories} kcal/day`,
      explanation:
        r.dailyCalories < r.tdee
          ? 'This is a calorie deficit below your TDEE - it drives fat loss while high protein protects your muscle.'
          : r.dailyCalories > r.tdee
            ? 'This is a slight surplus above your TDEE to support muscle growth.'
            : 'This matches your TDEE to maintain your current weight.',
    },
    {
      metric: 'Protein',
      value: `${r.proteinTargetG} g/day`,
      explanation:
        'Protein preserves and builds muscle, especially in a deficit, and keeps you full. Affordable sources: eggs, dal, chicken, soya, curd.',
    },
    {
      metric: 'Fat',
      value: `${r.fatTargetG} g/day`,
      explanation:
        'Set at about 25% of your calories to support hormones. Mostly from cooking oil, nuts, eggs and fish.',
    },
    {
      metric: 'Carbohydrates',
      value: `${r.carbTargetG} g/day`,
      explanation:
        'Carbs fuel your workouts and fill the remaining calories after protein and fat. Rice, roti, oats and fruit are your budget-friendly options.',
    },
  ];
}
