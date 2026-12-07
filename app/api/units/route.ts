/**
 * GET /api/units — unità di misura già usate negli ingredienti, nella forma unica di `displayUnit`
 * («gr» e «g» contano insieme), dalla più usata. Alimenta la tendina `UnitCombobox` del form
 * ricetta: non c'è un catalogo delle unità, l'elenco è quello che le ricette usano davvero.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { displayUnit } from "@/lib/units";

export async function GET() {
  const guard = await requireAdmin();
  if (guard) return guard;

  const groups = await db.ingredient.groupBy({ by: ["unit"], _count: { _all: true } });
  const counts = new Map<string, number>();
  for (const g of groups) {
    const unit = displayUnit(g.unit);
    if (unit) counts.set(unit, (counts.get(unit) ?? 0) + g._count._all);
  }
  const units = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "it"))
    .map(([unit]) => unit);
  return NextResponse.json(units);
}
