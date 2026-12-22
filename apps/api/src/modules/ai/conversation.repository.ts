import type { MessageRole } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { estimateTokens, type MemoryMessage } from './memory.js';

/**
 * Conversation persistence. Every read is scoped by userId in the WHERE clause
 * rather than fetched-then-checked, so a wrong id simply returns nothing and
 * ownership can never be accidentally skipped by a caller.
 */
export const conversationRepository = {
  /**
   * Create a thread and its first exchange atomically. Creating the row only
   * after the model has answered means a failed call leaves no empty ghost
   * conversation behind.
   */
  async createWithTurn(
    userId: string,
    title: string | null,
    userContent: string,
    assistantContent: string,
  ): Promise<string> {
    return prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.create({ data: { userId, title } });
      await tx.coachMessage.createMany({
        data: [
          {
            conversationId: conversation.id,
            role: 'USER',
            content: userContent,
            tokenEstimate: estimateTokens(userContent),
          },
          {
            conversationId: conversation.id,
            role: 'ASSISTANT',
            content: assistantContent,
            tokenEstimate: estimateTokens(assistantContent),
          },
        ],
      });
      return conversation.id;
    });
  },

  /** Returns null when the conversation does not exist OR is not this user's. */
  async findOwned(userId: string, conversationId: string) {
    return prisma.conversation.findFirst({ where: { id: conversationId, userId } });
  },

  /** History after the summarization watermark, oldest first. */
  async listUnsummarized(conversationId: string, summarizedUpTo: Date | null) {
    const rows = await prisma.coachMessage.findMany({
      where: {
        conversationId,
        ...(summarizedUpTo ? { createdAt: { gt: summarizedUpTo } } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(
      (r): MemoryMessage => ({
        role: r.role as MemoryMessage['role'],
        content: r.content,
        tokenEstimate: r.tokenEstimate,
        createdAt: r.createdAt,
      }),
    );
  },

  async appendMessage(conversationId: string, role: MessageRole, content: string) {
    return prisma.coachMessage.create({
      data: { conversationId, role, content, tokenEstimate: estimateTokens(content) },
    });
  },

  /**
   * Persist both turns and bump the thread in one transaction: a conversation
   * must never end up holding a question with no answer, or vice versa.
   */
  async appendTurn(conversationId: string, userContent: string, assistantContent: string) {
    return prisma.$transaction(async (tx) => {
      await tx.coachMessage.create({
        data: {
          conversationId,
          role: 'USER',
          content: userContent,
          tokenEstimate: estimateTokens(userContent),
        },
      });
      await tx.coachMessage.create({
        data: {
          conversationId,
          role: 'ASSISTANT',
          content: assistantContent,
          tokenEstimate: estimateTokens(assistantContent),
        },
      });
      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });
    });
  },

  /** Advance the summary watermark after older turns have been compressed. */
  async saveSummary(conversationId: string, summary: string, summarizedUpTo: Date) {
    return prisma.conversation.update({
      where: { id: conversationId },
      data: { summary, summarizedUpTo },
    });
  },

  async listForUser(userId: string, limit = 30) {
    const rows = await prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      include: { _count: { select: { messages: true } } },
    });
    return rows.map((c) => ({
      id: c.id,
      title: c.title,
      messageCount: c._count.messages,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  },

  async getWithMessages(userId: string, conversationId: string) {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conversation) return null;
    return {
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: conversation.updatedAt.toISOString(),
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role as 'USER' | 'ASSISTANT',
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  },

  /** Scoped delete - returns 0 if the conversation belongs to someone else. */
  async deleteOwned(userId: string, conversationId: string): Promise<number> {
    const { count } = await prisma.conversation.deleteMany({
      where: { id: conversationId, userId },
    });
    return count;
  },
};
