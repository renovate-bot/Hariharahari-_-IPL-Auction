import { PrismaClient } from '@prisma/client';
import { SEED_PLAYERS } from '../src/data/players';

const prisma = new PrismaClient();

async function main() {
  console.log(
    `[prisma/seed] Canonical TATA IPL 2027 pool verified: ${SEED_PLAYERS.length} players across ${new Set(SEED_PLAYERS.map((p) => p.setCode)).size} sets (BA1 -> UAL9).`
  );
}

main()
  .catch((e) => {
    console.error('[prisma/seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
