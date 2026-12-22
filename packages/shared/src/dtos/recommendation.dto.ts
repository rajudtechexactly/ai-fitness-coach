export type RecommendationCategory =
  | 'LOGGING'
  | 'NUTRITION'
  | 'TRAINING'
  | 'RECOVERY'
  | 'BUDGET';

export interface RecommendationItemDto {
  code: string;
  category: RecommendationCategory;
  tone: 'positive' | 'improve' | 'neutral';
  title: string;
  detail: string;
}

export interface RecommendationsResponse {
  generatedAt: string;
  windowDays: number;
  daysLogged: number;
  /** Short framing note. The items below are always deterministic. */
  focusNote: string;
  /** Whether the note was AI-written or fell back to the rule-based summary. */
  noteGeneratedBy: 'AI' | 'RULES';
  /** Prioritised, capped list. Empty means nothing needs changing. */
  items: RecommendationItemDto[];
}
