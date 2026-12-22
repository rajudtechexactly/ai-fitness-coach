import { z } from 'zod';

/**
 * Coach chat contract (Milestone 16).
 *
 * NOTE the shape: the client sends ONE message plus an optional conversation id.
 * It deliberately cannot send a transcript - history is loaded server-side from
 * the database. A client-supplied transcript would let a user forge assistant
 * turns and steer the model past its own instructions.
 */
export const askCoachSchema = z.object({
  conversationId: z.string().cuid().optional(),
  message: z.string().min(1).max(4000),
});

export type AskCoachInput = z.infer<typeof askCoachSchema>;

export interface CoachMessageDto {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
}

/** A knowledge-base chunk that informed an answer. */
export interface CoachSourceDto {
  title: string;
  source: string;
}

export interface AskCoachResponse {
  conversationId: string;
  answer: string;
  /** Tools the coach consulted for this answer - surfaced for transparency. */
  toolsUsed: string[];
  /** Reference material retrieved for this answer, so advice is attributable. */
  sources: CoachSourceDto[];
  latencyMs: number;
}

export interface ConversationSummaryDto {
  id: string;
  title: string | null;
  messageCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface ConversationListResponse {
  conversations: ConversationSummaryDto[];
}

export interface ConversationDetailResponse {
  id: string;
  title: string | null;
  messages: CoachMessageDto[];
  createdAt: string;
  updatedAt: string;
}
