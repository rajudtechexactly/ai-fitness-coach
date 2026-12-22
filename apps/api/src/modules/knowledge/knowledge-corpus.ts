import type { KnowledgeChunkInput } from './knowledge.repository.js';

/**
 * The curated fitness and nutrition knowledge base (Milestone 18).
 *
 * SCOPE: general, evidence-based guidance ONLY. Nothing user-specific is ever
 * embedded here - a user's weight, plans, check-ins and history live in
 * relational tables and are read exactly by the coach tools (M15). Answering
 * questions about a user's own numbers from a fuzzy vector match would invert
 * this project's core rule that code owns the numbers.
 *
 * CHUNKING: one self-contained idea per chunk. A chunk is retrieved and injected
 * on its own, so it must make sense without its neighbours - no "as mentioned
 * above". Chunks are kept short so several fit in context together.
 *
 * SOURCING: every chunk cites where the claim comes from, so the coach can
 * attribute advice rather than asserting it from nowhere.
 *
 * INDIAN CONTEXT: food guidance leans on affordable local staples, since the
 * target user is on a modest budget and eats Bengali/Indian home food.
 */
export const KNOWLEDGE_CORPUS: KnowledgeChunkInput[] = [
  // ── NUTRITION ────────────────────────────────────────────
  {
    category: 'NUTRITION',
    title: 'Daily protein intake for body recomposition',
    content:
      'For losing fat while retaining or building muscle, aim for roughly 1.6 to 2.2 grams of protein per kilogram of bodyweight per day. Going far above this range gives no extra muscle benefit. Spreading intake across three or four meals is easier than one large serving. Affordable sources include eggs, dal, curd, soya chunks, chana, milk, paneer, and local fish.',
    source: 'ISSN Position Stand: Protein and Exercise (2017)',
  },
  {
    category: 'NUTRITION',
    title: 'Calorie deficit size for sustainable fat loss',
    content:
      'A deficit of roughly 300 to 500 calories per day usually produces about 0.25 to 0.5 kg of fat loss per week. Larger deficits cost more muscle, energy, and training quality, and are harder to sustain. Weight fluctuates daily with water, salt, and food volume, so judge progress on a weekly average rather than any single morning reading.',
    source: 'Academy of Nutrition and Dietetics: Weight Management',
  },
  {
    category: 'NUTRITION',
    title: 'Protein timing matters far less than daily total',
    content:
      'The idea of a narrow 30-minute anabolic window after training is not supported by current evidence. Total daily protein matters far more than precise timing. Eating protein within a few hours either side of training is sufficient for almost everyone.',
    source: 'Schoenfeld and Aragon: Nutrient Timing Revisited (2013)',
  },
  {
    category: 'NUTRITION',
    title: 'Cheap high-protein Indian vegetarian foods',
    content:
      'Budget-friendly vegetarian protein sources common in Indian kitchens include soya chunks, which are among the cheapest protein per rupee, along with masoor and moor dal, chana and rajma, paneer, curd, milk, and peanuts. Combining a dal with rice or roti across the day covers the amino acids you need. Soya chunks and eggs typically give the most protein per rupee.',
    source: 'ICMR-NIN Indian Food Composition Tables',
  },
  {
    category: 'NUTRITION',
    title: 'Carbohydrates are not the enemy of fat loss',
    content:
      'Fat loss is driven by an overall calorie deficit, not by avoiding carbohydrates. Rice and roti can stay in the diet during fat loss. Carbohydrates around training help performance. Low-carb diets work when they help someone eat fewer calories overall, not because carbohydrates are uniquely fattening.',
    source: 'Hall et al: Carbohydrate Restriction and Body Fat (2015)',
  },
  {
    category: 'NUTRITION',
    title: 'Fibre, satiety and vegetable volume',
    content:
      'High-fibre, high-volume foods such as seasonal vegetables, salads, whole dals and fruit help you feel full on fewer calories. Adding a large portion of vegetables to lunch and dinner is one of the easiest ways to stay in a deficit without constant hunger. Aim for vegetables at two meals a day.',
    source: 'Rolls: Dietary Energy Density and Weight Management',
  },
  {
    category: 'NUTRITION',
    title: 'Hydration and daily water intake',
    content:
      'Most adults do well with roughly 2.5 to 3.5 litres of total water per day, more in hot weather or with heavy sweating. Thirst and pale-yellow urine are reasonable everyday guides. Drinking water before meals can modestly reduce appetite. There is no benefit to forcing very large amounts beyond your needs.',
    source: 'EFSA Panel on Dietetic Products: Water Adequate Intake',
  },
  {
    category: 'NUTRITION',
    title: 'Alcohol and body composition',
    content:
      'Alcohol supplies about 7 calories per gram, blunts fat oxidation while it is being metabolised, and impairs sleep quality and recovery. It also tends to loosen food restraint. Occasional drinking will not ruin progress, but frequent drinking slows fat loss and recovery noticeably.',
    source: 'Parr et al: Alcohol and Post-Exercise Recovery (2014)',
  },
  {
    category: 'NUTRITION',
    title: 'Eating out and street food while on a plan',
    content:
      'You do not need to avoid eating out. Practical tactics: pick a grilled or tandoori protein over a fried or heavily gravied one, ask for less oil where possible, treat naan and biryani as the calorie-dense items they are, and keep the rest of the day lighter in fat if you know a heavy meal is coming. One meal does not undo a week.',
    source: 'Academy of Nutrition and Dietetics: Eating Out Guidance',
  },

  // ── TRAINING ─────────────────────────────────────────────
  {
    category: 'TRAINING',
    title: 'Progressive overload for beginners',
    content:
      'Progressive overload means gradually increasing the demand on a muscle over time. The simplest beginner method: when you can complete every prescribed set at the top of the rep range with good form, add a small amount of weight next session. Adding a single rep or the smallest plate is enough. Trying to add weight every single session leads to form breakdown.',
    source: 'NSCA Essentials of Strength Training and Conditioning',
  },
  {
    category: 'TRAINING',
    title: 'Weekly training volume per muscle group',
    content:
      'Around 10 to 20 hard sets per muscle group per week drives muscle growth for most trainees. Beginners make excellent progress at the lower end of that range. Volume is best spread across two sessions per muscle group per week rather than one very long session.',
    source: 'Schoenfeld et al: Dose-Response Resistance Training (2017)',
  },
  {
    category: 'TRAINING',
    title: 'Why compound lifts come first in a session',
    content:
      'Compound movements such as squats, presses, rows and deadlifts train several muscle groups at once and allow the heaviest loading. Performing them early, while you are freshest, means better form and more productive work. Isolation exercises come afterwards to finish off individual muscles.',
    source: 'NSCA Exercise Order Guidelines',
  },
  {
    category: 'TRAINING',
    title: 'Rep ranges for strength and muscle growth',
    content:
      'Muscle growth happens across a wide rep range, roughly 5 to 30 reps, as long as sets are taken close to failure. Heavier sets of 5 to 8 build strength most efficiently; sets of 8 to 15 are a practical middle ground for size with less joint stress. Very high-rep sets work but are uncomfortable and rarely necessary.',
    source: 'Schoenfeld et al: Loading Recommendations for Hypertrophy',
  },
  {
    category: 'TRAINING',
    title: 'How close to failure should you train',
    content:
      'Most productive sets should end with roughly one to three reps left in reserve. Consistently training every set to absolute failure adds fatigue faster than it adds results and makes it harder to recover for the next session. Beginners in particular tend to underestimate how hard they are working, so leaving a couple of reps back is a safe default.',
    source: 'Helms et al: Reps in Reserve and Autoregulation (2016)',
  },
  {
    category: 'TRAINING',
    title: 'Rest periods between sets',
    content:
      'For compound lifts, resting two to three minutes between sets preserves strength across the workout and supports better growth than very short rests. Isolation work recovers faster and can use 60 to 90 seconds. Cutting rest short mainly reduces the quality of your later sets.',
    source: 'Schoenfeld et al: Rest Interval Length and Hypertrophy (2016)',
  },
  {
    category: 'TRAINING',
    title: 'Cardio alongside weight training',
    content:
      'Moderate cardio supports heart health and adds to your calorie expenditure without meaningfully harming muscle gains. Walking is the most sustainable option for someone with a desk job, and 7000 to 10000 steps a day is a reasonable target. Keeping hard cardio and leg training on separate days, or several hours apart, reduces interference.',
    source: 'Wilson et al: Concurrent Training Meta-Analysis (2012)',
  },
  {
    category: 'TRAINING',
    title: 'Training frequency and split choice',
    content:
      'For a beginner, what matters most is total weekly volume and consistency, not the specific split. Full-body sessions three days a week and an upper/lower or push/pull/legs arrangement across four to five days all work. Choose the split you can actually attend every week.',
    source: 'NSCA Program Design Guidelines',
  },
  {
    category: 'TRAINING',
    title: 'Warming up before lifting',
    content:
      'Five to ten minutes of light cardio followed by two or three progressively heavier warm-up sets of your first exercise is enough. The purpose is to raise body temperature and rehearse the movement pattern. Long static stretching before lifting is unnecessary and can slightly reduce strength for that session.',
    source: 'Behm and Chaouachi: Warm-Up and Stretching Review (2011)',
  },
  {
    category: 'TRAINING',
    title: 'Losing progress after missing sessions',
    content:
      'Missing a week or two of training does not undo your progress. Strength declines slowly, and muscle is regained faster than it was originally built thanks to muscle memory. After a break, restart at a slightly lighter weight for a session or two rather than trying to resume exactly where you stopped.',
    source: 'Journal of Applied Physiology: Detraining and Retraining',
  },

  // ── RECOVERY ─────────────────────────────────────────────
  {
    category: 'RECOVERY',
    title: 'Sleep and body composition',
    content:
      'Sleeping less than about seven hours consistently reduces fat loss, increases hunger via changes to appetite hormones, and impairs training performance and recovery. Improving sleep is often the highest-return change a busy office worker can make. A consistent sleep and wake time matters as much as total hours.',
    source: 'Nedeltcheva et al: Insufficient Sleep and Fat Loss (2010)',
  },
  {
    category: 'RECOVERY',
    title: 'Muscle soreness is not a measure of a good workout',
    content:
      'Delayed onset muscle soreness reflects unfamiliar work more than effective work. Soreness usually fades as you adapt to a movement, even while you keep getting stronger. Judge a programme by whether your performance improves over weeks, not by how sore you feel the next day.',
    source: 'Journal of Strength and Conditioning Research: DOMS Review',
  },
  {
    category: 'RECOVERY',
    title: 'Rest days and why they are productive',
    content:
      'Muscle is built during recovery, not during the session itself. Rest days let tissue repair and the nervous system recover so you can train hard again. One or two rest days a week suits most people training four to five days. Light walking on rest days aids recovery and adds activity without adding fatigue.',
    source: 'ACSM Position Stand: Progression Models in Resistance Training',
  },
  {
    category: 'RECOVERY',
    title: 'Managing stress and its effect on progress',
    content:
      'High life stress raises cortisol, worsens sleep, increases appetite for calorie-dense food, and reduces training quality. During stressful periods it is often better to hold your training steady rather than push for new records. Walking, daylight exposure, and a consistent sleep schedule are practical countermeasures.',
    source: 'Stults-Kolehmainen and Sinha: Stress and Physical Activity (2014)',
  },
  {
    category: 'RECOVERY',
    title: 'Signs you are under-recovering',
    content:
      'Persistent fatigue, strength dropping across several sessions, disturbed sleep, ongoing joint aches, irritability and loss of motivation together suggest you are not recovering. The usual causes are too little sleep, too aggressive a calorie deficit, or too much training volume added too quickly. Reducing volume for a week usually resolves it.',
    source: 'Kreher and Schwartz: Overtraining Syndrome (2012)',
  },

  // ── INJURY PREVENTION ────────────────────────────────────
  {
    category: 'INJURY_PREVENTION',
    title: 'Knee pain during squats',
    content:
      'Knee discomfort when starting squats often traces to loading too heavy too soon, letting the knees collapse inward, or limited ankle mobility. Reducing the weight, controlling the descent, and squatting only as deep as you can hold position usually helps. Sharp, persistent, or swelling-related pain is different: stop and see a qualified doctor or physiotherapist rather than training through it.',
    source: 'British Journal of Sports Medicine: Patellofemoral Pain Consensus',
  },
  {
    category: 'INJURY_PREVENTION',
    title: 'Lower back discomfort when deadlifting',
    content:
      'Mild muscular tightness in the lower back after deadlifts is common; sharp pain is not. The usual causes are rounding the lower back under load, letting the bar drift away from the body, or jumping up in weight too quickly. Reduce the load, keep the bar close, and brace the trunk. Pain that radiates down the leg or persists needs a doctor, not an adjustment to technique.',
    source: 'British Journal of Sports Medicine: Low Back Pain in Athletes',
  },
  {
    category: 'INJURY_PREVENTION',
    title: 'Shoulder pain during pressing',
    content:
      'Shoulder pain in pressing movements is often linked to flaring the elbows straight out, an excessively wide grip, or too much pressing volume relative to pulling work. Balancing pressing with rowing, tucking the elbows somewhat, and reducing load usually helps. Persistent pain, night pain, or weakness should be assessed by a doctor or physiotherapist.',
    source: 'Journal of Orthopaedic and Sports Physical Therapy: Shoulder Impingement',
  },
  {
    category: 'INJURY_PREVENTION',
    title: 'The difference between discomfort and injury',
    content:
      'Effort discomfort during a hard set, and general muscular soreness for a day or two afterwards, are normal. Warning signs that need medical attention are sharp or stabbing pain, pain that persists at rest or at night, swelling, joint instability, numbness or tingling, or pain that gets worse session after session. Training through those risks turning a small problem into a lasting one.',
    source: 'ACSM Guidelines for Exercise Testing and Prescription',
  },

  // ── SUPPLEMENTATION ──────────────────────────────────────
  {
    category: 'SUPPLEMENTATION',
    title: 'Which supplements are actually worth the money',
    content:
      'Very few supplements have strong evidence behind them. Creatine monohydrate is the best supported for strength and muscle, and it is inexpensive. Whey protein is a convenience rather than a necessity if you can hit your protein target from food. Fat burners, detox teas and testosterone boosters are not worth buying. Supplements matter far less than consistent training, protein and sleep.',
    source: 'Examine.com Supplement Evidence Summaries',
  },
  {
    category: 'SUPPLEMENTATION',
    title: 'How to take creatine monohydrate',
    content:
      'Three to five grams of creatine monohydrate daily is the standard dose, taken at any time of day, with or without food. Loading phases are optional and only make it work sooner, not better. Plain monohydrate is the cheapest and most studied form; expensive variants offer no advantage. Any initial weight gain is water inside the muscle, not fat.',
    source: 'ISSN Position Stand: Creatine Supplementation (2017)',
  },
  {
    category: 'SUPPLEMENTATION',
    title: 'Whey protein versus whole food',
    content:
      'Whey protein is simply a convenient, fast-digesting protein source. It has no unique muscle-building property that food lacks. If you can reach your protein target with eggs, dal, curd, soya and fish, you do not need it. It becomes useful when a busy schedule makes a real meal impractical, or when appetite is limited.',
    source: 'ISSN Position Stand: Protein and Exercise (2017)',
  },
  {
    category: 'SUPPLEMENTATION',
    title: 'Multivitamins and vitamin D',
    content:
      'A multivitamin is not required if you eat a varied diet, though it is a cheap insurance policy when vegetable intake is low. Vitamin D deficiency is common among people who work indoors, and correcting a genuine deficiency helps general health. Test before supplementing at high doses, and ask a doctor rather than self-prescribing.',
    source: 'Indian Council of Medical Research: Micronutrient Guidelines',
  },
  {
    category: 'SUPPLEMENTATION',
    title: 'Pre-workout supplements and caffeine',
    content:
      'The active ingredient in most pre-workouts is caffeine, at roughly 150 to 300 milligrams. Plain coffee achieves the same effect far more cheaply. Caffeine genuinely improves training performance and perceived effort. Taken late in the day it disrupts sleep, which costs more than the workout boost gains, so keep it to the morning or early afternoon.',
    source: 'Guest et al: ISSN Position Stand on Caffeine (2021)',
  },

  // ── MYTH BUSTING ─────────────────────────────────────────
  {
    category: 'MYTH_BUSTING',
    title: 'Spot reduction does not work',
    content:
      'You cannot choose where your body loses fat. Abdominal exercises strengthen abdominal muscles but do not preferentially burn belly fat. Fat loss happens across the whole body in a pattern largely set by genetics. The route to a leaner midsection is an overall calorie deficit plus resistance training to retain muscle.',
    source: 'Vispute et al: Abdominal Exercise Training and Fat (2011)',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'Lifting weights will not make beginners bulky by accident',
    content:
      'Building a large amount of muscle takes years of consistent training and eating in a surplus. A beginner training a few days a week in a calorie deficit will get stronger and look leaner, not bulky. Resistance training during fat loss is precisely what preserves muscle so the weight lost is mostly fat.',
    source: 'ACSM Resistance Training Guidelines',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'Eating late at night does not itself cause fat gain',
    content:
      'Total daily calories determine fat gain, not the clock. Late eating is associated with weight gain mainly because late-night food is often snacking on top of a full day of eating. If a late dinner fits your daily intake, it is not a problem. A very heavy meal right before bed may disturb sleep, which matters for its own reasons.',
    source: 'Fournier et al: Meal Timing and Body Weight Review',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'You cannot turn fat into muscle',
    content:
      'Fat and muscle are different tissues, and one does not convert into the other. What people call body recomposition is two processes happening at once: losing fat while building or maintaining muscle. This is realistic for beginners and for people returning after a break, and it is why the scale can barely move while your body visibly changes.',
    source: 'Barakat et al: Body Recomposition Review (2020)',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'Sweating is not a measure of fat burned',
    content:
      'Sweat is temperature regulation, not a measure of fat loss. A hot room or a sweat suit makes you lose water weight, which returns as soon as you drink. Deliberately dehydrating yourself impairs performance and is dangerous in hot weather. Judge a workout by the work performed, not by how much you sweat.',
    source: 'ACSM Position Stand: Exercise and Fluid Replacement',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'The scale going up does not mean you failed',
    content:
      'Daily bodyweight swings of one to two kilograms are normal and come from water, sodium, carbohydrate intake, and undigested food. Starting a new training programme can also cause temporary water retention in the muscles. Use a weekly average and look at the trend across several weeks rather than reacting to a single reading.',
    source: 'Academy of Nutrition and Dietetics: Weight Monitoring Guidance',
  },
  {
    category: 'MYTH_BUSTING',
    title: 'Detox teas and cleanses do not remove toxins',
    content:
      'Your liver and kidneys already handle detoxification. Detox teas and cleanse products mainly act as diuretics or laxatives, producing temporary water and stool weight loss that returns immediately. They are an expensive way to lose nothing, and some are actively unsafe.',
    source: 'National Center for Complementary and Integrative Health: Detoxes',
  },
];
