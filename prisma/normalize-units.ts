/**
 * Riscrive le unità degli ingredienti nella forma unica di `displayUnit` (lib/units.ts):
 * «gr»/«gg» → «g», «qb»/«qp» → «q.b.», minuscole, refusi noti; stringa vuota → null.
 * Una tantum (07/12/2026): da allora il salvataggio applica già `displayUnit`.
 *
 *   npx tsx --tsconfig prisma/tsconfig.json prisma/normalize-units.ts           # prova: mostra cosa cambierebbe
 *   npx tsx --tsconfig prisma/tsconfig.json prisma/normalize-units.ts --apply   # scrive (con backup)
 *
 * Prima di scrivere salva in `prisma/backups/` (fuori da git) le coppie id → unità vecchia:
 * con quel file si torna indietro riga per riga.
 */

import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { displayUnit } from "../lib/units";

const adapter = new PrismaPg(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter } as never);
const apply = process.argv.includes("--apply");

async function main() {
  const rows: { id: number; unit: string | null }[] = await prisma.ingredient.findMany({
    where: { unit: { not: null } },
    select: { id: true, unit: true },
  });
  const changes = rows
    .map((r) => ({ id: r.id, from: r.unit, to: displayUnit(r.unit) }))
    .filter((c) => c.from !== c.to);

  const summary = new Map<string, number>();
  for (const c of changes) {
    const k = `${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`;
    summary.set(k, (summary.get(k) ?? 0) + 1);
  }
  console.log(`Righe con unità: ${rows.length}, da cambiare: ${changes.length}`);
  for (const [k, n] of [...summary].sort((a, b) => b[1] - a[1])) console.log(`  ${k}  ×${n}`);

  if (!apply || changes.length === 0) {
    if (!apply) console.log("\nProva a vuoto: nulla è stato scritto. Aggiungi --apply per scrivere.");
    return;
  }

  mkdirSync("prisma/backups", { recursive: true });
  const file = `prisma/backups/units-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(changes.map(({ id, from }) => ({ id, unit: from })), null, 2));
  console.log(`\nBackup: ${file}`);

  // Una update per valore di arrivo, tutte in una transazione
  const byTarget = new Map<string | null, number[]>();
  for (const c of changes) byTarget.set(c.to, [...(byTarget.get(c.to) ?? []), c.id]);
  const results = await prisma.$transaction(
    [...byTarget].map(([unit, ids]) => prisma.ingredient.updateMany({ where: { id: { in: ids } }, data: { unit } }))
  );
  console.log(`Scritte ${results.reduce((n: number, r: { count: number }) => n + r.count, 0)} righe.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
