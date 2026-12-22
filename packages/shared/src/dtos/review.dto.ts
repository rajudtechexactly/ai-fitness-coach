export interface Recommendation {
  title: string;
  detail: string;
  tone: 'positive' | 'improve' | 'neutral';
}

export interface WeeklyReviewDto {
  id: string;
  userId: string;
  weekStartDate: string; // YYYY-MM-DD (Monday)
  weekEndDate: string; // YYYY-MM-DD (Sunday)

  weightChangeKg: number | null;
  workoutConsistencyPct: number | null;
  avgProteinG: number | null;
  avgSleepHours: number | null;
  daysCheckedIn: number;

  reportText: string;
  recommendations: Recommendation[];

  /**
   * Which layer wrote the narrative. 'RULES' means the AI was unavailable, or
   * its draft stated numbers the analyzer did not produce and was rejected.
   */
  generatedBy: 'AI' | 'RULES';

  createdAt: string;
}

export interface WeeklyReviewResponse {
  review: WeeklyReviewDto | null;
}

export interface WeeklyReviewHistoryResponse {
  reviews: WeeklyReviewDto[];
}
