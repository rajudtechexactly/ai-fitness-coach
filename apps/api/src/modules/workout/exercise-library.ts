import { WorkoutType } from '@fitness/shared';

/**
 * Curated beginner exercise library (full commercial gym).
 * Compound-first, moderate volume appropriate for a novice doing body
 * recomposition. Deterministic reference data — the AI never invents exercises.
 */
export interface LibraryExercise {
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  notes?: string;
}

const OVERLOAD =
  'Add ~2.5kg (or 1 rep) once you complete every set at the top of the rep range with good form.';

/** Progressive-overload note is uniform for beginners; attached at build time. */
export function overloadNote(): string {
  return OVERLOAD;
}

export const EXERCISE_LIBRARY: Record<WorkoutType, LibraryExercise[]> = {
  PUSH: [
    { name: 'Barbell Bench Press', sets: 3, reps: '8-10', restSeconds: 120, notes: 'Keep shoulder blades retracted; control the descent.' },
    { name: 'Incline Dumbbell Press', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Seated Dumbbell Shoulder Press', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Cable Chest Fly', sets: 3, reps: '12-15', restSeconds: 60 },
    { name: 'Triceps Rope Pushdown', sets: 3, reps: '12-15', restSeconds: 60 },
  ],
  PULL: [
    { name: 'Lat Pulldown', sets: 3, reps: '10-12', restSeconds: 90, notes: 'Drive elbows down; avoid swinging.' },
    { name: 'Barbell Row', sets: 3, reps: '8-10', restSeconds: 120, notes: 'Flat back; pull to lower ribs.' },
    { name: 'Seated Cable Row', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Face Pull', sets: 3, reps: '15', restSeconds: 60 },
    { name: 'Dumbbell Biceps Curl', sets: 3, reps: '12-15', restSeconds: 60 },
  ],
  LEGS: [
    { name: 'Barbell Back Squat', sets: 3, reps: '8-10', restSeconds: 150, notes: 'Brace core; break at hips and knees together.' },
    { name: 'Romanian Deadlift', sets: 3, reps: '10-12', restSeconds: 120, notes: 'Hinge at hips; feel the hamstring stretch.' },
    { name: 'Leg Press', sets: 3, reps: '12-15', restSeconds: 90 },
    { name: 'Seated Leg Curl', sets: 3, reps: '12-15', restSeconds: 60 },
    { name: 'Standing Calf Raise', sets: 4, reps: '15', restSeconds: 45 },
  ],
  UPPER: [
    { name: 'Barbell Bench Press', sets: 3, reps: '8-10', restSeconds: 120 },
    { name: 'Lat Pulldown', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Seated Dumbbell Shoulder Press', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Seated Cable Row', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Triceps Rope Pushdown', sets: 2, reps: '12-15', restSeconds: 60 },
    { name: 'Dumbbell Biceps Curl', sets: 2, reps: '12-15', restSeconds: 60 },
  ],
  LOWER: [
    { name: 'Barbell Back Squat', sets: 3, reps: '8-10', restSeconds: 150 },
    { name: 'Romanian Deadlift', sets: 3, reps: '10-12', restSeconds: 120 },
    { name: 'Leg Press', sets: 3, reps: '12-15', restSeconds: 90 },
    { name: 'Seated Leg Curl', sets: 3, reps: '12-15', restSeconds: 60 },
    { name: 'Standing Calf Raise', sets: 4, reps: '15', restSeconds: 45 },
  ],
  FULL_BODY: [
    { name: 'Barbell Back Squat', sets: 3, reps: '8-10', restSeconds: 150 },
    { name: 'Barbell Bench Press', sets: 3, reps: '8-10', restSeconds: 120 },
    { name: 'Lat Pulldown', sets: 3, reps: '10-12', restSeconds: 90 },
    { name: 'Seated Dumbbell Shoulder Press', sets: 2, reps: '10-12', restSeconds: 90 },
    { name: 'Dumbbell Biceps Curl', sets: 2, reps: '12-15', restSeconds: 60 },
  ],
  CARDIO: [
    { name: 'Incline Treadmill Walk', sets: 1, reps: '30 min', restSeconds: 0, notes: 'Moderate incline, brisk pace; aim for zone 2.' },
    { name: 'Stationary Cycling', sets: 1, reps: '15 min', restSeconds: 0 },
  ],
  REST: [],
};

/**
 * Dynamic stretching / movement prep, done BEFORE the main work.
 *
 * Dynamic movements raise tissue temperature and rehearse the patterns the
 * session will use. Static stretching is deliberately NOT here: held stretches
 * before lifting slightly reduce force output, which is why they belong in the
 * cool-down instead.
 *
 * `sets: 1` throughout - these are single prep rounds, not working sets, and
 * rest is 0 because you flow straight from one into the next.
 */
const GENERAL_WARMUP: LibraryExercise[] = [
  {
    name: 'Easy Cardio (bike, row or brisk walk)',
    sets: 1,
    reps: '5 min',
    restSeconds: 0,
    notes: 'Raise your heart rate and body temperature. You should be warm, not tired.',
  },
];

export const WARMUP_LIBRARY: Record<WorkoutType, LibraryExercise[]> = {
  PUSH: [
    ...GENERAL_WARMUP,
    { name: 'Arm Circles', sets: 1, reps: '30 s', restSeconds: 0, notes: 'Small to large, both directions.' },
    { name: 'Band Pull-Apart', sets: 1, reps: '15', restSeconds: 0, notes: 'Wakes up the upper back so the shoulders sit well.' },
    { name: 'Shoulder Dislocates with Band or Stick', sets: 1, reps: '10', restSeconds: 0 },
    { name: 'Push-Up to Down Dog', sets: 1, reps: '8', restSeconds: 0 },
    { name: 'Empty Bar Bench Press', sets: 2, reps: '10', restSeconds: 30, notes: 'Rehearse the exact groove before loading up.' },
  ],
  PULL: [
    ...GENERAL_WARMUP,
    { name: 'Band Pull-Apart', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'Scapular Pull-Up or Scap Retraction', sets: 1, reps: '10', restSeconds: 0, notes: 'Teaches the shoulder blades to move before the arms do.' },
    { name: 'Cat-Cow', sets: 1, reps: '10', restSeconds: 0 },
    { name: 'Light Lat Pulldown', sets: 2, reps: '12', restSeconds: 30 },
  ],
  LEGS: [
    ...GENERAL_WARMUP,
    { name: 'Leg Swings (front-back, side-side)', sets: 1, reps: '10 each side', restSeconds: 0 },
    { name: 'Bodyweight Squat', sets: 1, reps: '15', restSeconds: 0, notes: 'Sink into the bottom position and feel it open up.' },
    { name: 'Walking Lunge', sets: 1, reps: '10 each side', restSeconds: 0 },
    { name: 'Glute Bridge', sets: 1, reps: '15', restSeconds: 0, notes: 'Switches the glutes on before they have to work.' },
    { name: 'Empty Bar Squat', sets: 2, reps: '10', restSeconds: 30 },
  ],
  UPPER: [
    ...GENERAL_WARMUP,
    { name: 'Arm Circles', sets: 1, reps: '30 s', restSeconds: 0 },
    { name: 'Band Pull-Apart', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'Shoulder Dislocates with Band or Stick', sets: 1, reps: '10', restSeconds: 0 },
    { name: 'Cat-Cow', sets: 1, reps: '10', restSeconds: 0 },
  ],
  LOWER: [
    ...GENERAL_WARMUP,
    { name: 'Leg Swings (front-back, side-side)', sets: 1, reps: '10 each side', restSeconds: 0 },
    { name: 'Bodyweight Squat', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'Glute Bridge', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'Hip Airplane or Standing Hip Circle', sets: 1, reps: '8 each side', restSeconds: 0 },
  ],
  FULL_BODY: [
    ...GENERAL_WARMUP,
    { name: 'Arm Circles', sets: 1, reps: '30 s', restSeconds: 0 },
    { name: 'Leg Swings (front-back, side-side)', sets: 1, reps: '10 each side', restSeconds: 0 },
    { name: 'Bodyweight Squat', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'Band Pull-Apart', sets: 1, reps: '15', restSeconds: 0 },
    { name: 'World\'s Greatest Stretch', sets: 1, reps: '5 each side', restSeconds: 0 },
  ],
  CARDIO: [
    { name: 'Easy Pace Build-Up', sets: 1, reps: '5 min', restSeconds: 0, notes: 'Start slow and ease into your working pace.' },
    { name: 'Leg Swings (front-back, side-side)', sets: 1, reps: '10 each side', restSeconds: 0 },
  ],
  REST: [],
};

/**
 * Static stretching, done AFTER the main work, when the tissue is warm.
 *
 * Held for 30 seconds - long enough to matter, short enough that people
 * actually do it. Targets the muscles the session just loaded.
 */
export const COOLDOWN_LIBRARY: Record<WorkoutType, LibraryExercise[]> = {
  PUSH: [
    { name: 'Doorway Chest Stretch', sets: 1, reps: '30 s each side', restSeconds: 0, notes: 'Forearm on the frame, step through gently.' },
    { name: 'Overhead Triceps Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Cross-Body Shoulder Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Child\'s Pose', sets: 1, reps: '45 s', restSeconds: 0 },
  ],
  PULL: [
    { name: 'Lat Stretch on Rack or Doorway', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Seated Forward Fold', sets: 1, reps: '45 s', restSeconds: 0 },
    { name: 'Biceps Wall Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Child\'s Pose', sets: 1, reps: '45 s', restSeconds: 0 },
  ],
  LEGS: [
    { name: 'Standing Quad Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Seated Hamstring Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Pigeon Pose (glutes)', sets: 1, reps: '45 s each side', restSeconds: 0 },
    { name: 'Standing Calf Stretch on Wall', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Butterfly Stretch (adductors)', sets: 1, reps: '45 s', restSeconds: 0 },
  ],
  UPPER: [
    { name: 'Doorway Chest Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Lat Stretch on Rack or Doorway', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Overhead Triceps Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Neck Side Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
  ],
  LOWER: [
    { name: 'Standing Quad Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Seated Hamstring Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Hip Flexor Lunge Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Standing Calf Stretch on Wall', sets: 1, reps: '30 s each side', restSeconds: 0 },
  ],
  FULL_BODY: [
    { name: 'Standing Quad Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Seated Hamstring Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Doorway Chest Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Child\'s Pose', sets: 1, reps: '45 s', restSeconds: 0 },
  ],
  CARDIO: [
    { name: 'Standing Calf Stretch on Wall', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Standing Quad Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
    { name: 'Seated Hamstring Stretch', sets: 1, reps: '30 s each side', restSeconds: 0 },
  ],
  REST: [],
};
