/**
 * Seed the trusted nutrition staple table. The data lives in seed-data.ts so
 * integration tests can seed from the same source as a real deployment.
 */
import { PrismaClient } from '@prisma/client';
import { NUTRITION_SEED } from './seed-data.js';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log(`Seeding ${NUTRITION_SEED.length} nutrition staples...`);
  for (const item of NUTRITION_SEED) {
    await prisma.nutritionItem.upsert({
      where: { name: item.name },
      create: item,
      update: item, // idempotent: re-running refreshes macros/cost
    });
  }
  const count = await prisma.nutritionItem.count();
  console.log(`Nutrition table now has ${count} items.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
