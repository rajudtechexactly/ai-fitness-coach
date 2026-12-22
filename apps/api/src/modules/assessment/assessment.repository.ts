import type { Assessment, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const assessmentRepository = {
  create(data: Prisma.AssessmentUncheckedCreateInput): Promise<Assessment> {
    return prisma.assessment.create({ data });
  },

  findLatest(userId: string): Promise<Assessment | null> {
    return prisma.assessment.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },
};
