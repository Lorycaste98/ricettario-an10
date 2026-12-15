/**
 * PATCH /api/menus/[id]/schedule — orari di una ricetta del menù nella modalità cucina (admin).
 *
 * Body: { recipeId: number, cookStartAt?: string | null, stepPins?: { n, at } | null, stepMins?: { n, mins } | null }
 *   cookStartAt = ricetta spostata tutta intera (ISO); null = di nuovo pronta per il servizio.
 *   stepPins    = ore fissate sui passi (forma in lib/cook-timeline.ts); null = nessuna.
 *   stepMins    = durate dei passi cambiate per questo menù; null = quelle della ricetta.
 *   Una chiave assente non viene toccata.
 */

import { type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { revalidateMenus } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { normalizeStepMins, normalizeStepPins } from "@/lib/cook-timeline";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/menus/[id]/schedule">
) {
  const guard = await requireAdmin();
  if (guard) return guard;

  const { id } = await ctx.params;
  const menuId = Number(id);
  if (isNaN(menuId)) return err("ID non valido", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err("Body JSON non valido");
  }

  const b = body as { recipeId?: unknown; cookStartAt?: unknown; stepPins?: unknown; stepMins?: unknown };
  if (typeof b.recipeId !== "number" || !Number.isInteger(b.recipeId)) {
    return err("Il campo 'recipeId' deve essere un intero");
  }
  const recipeId = b.recipeId;

  const data: Prisma.MenuRecipeUpdateInput = {};
  if ("cookStartAt" in b) {
    let startDate: Date | null = null;
    if (b.cookStartAt !== null) {
      if (typeof b.cookStartAt !== "string") return err("'cookStartAt' deve essere una stringa ISO o null");
      startDate = new Date(b.cookStartAt);
      if (isNaN(startDate.getTime())) return err("'cookStartAt' non è una data valida");
    }
    data.cookStartAt = startDate;
  }
  if ("stepPins" in b) {
    const pins = b.stepPins === null ? null : normalizeStepPins(b.stepPins);
    if (b.stepPins !== null && !pins) return err("'stepPins' non valido");
    data.stepPins = pins ? { n: pins.n, at: pins.at } : Prisma.DbNull;
  }
  if ("stepMins" in b) {
    const mins = b.stepMins === null ? null : normalizeStepMins(b.stepMins);
    if (b.stepMins !== null && !mins) return err("'stepMins' non valido");
    data.stepMins = mins ? { n: mins.n, mins: mins.mins } : Prisma.DbNull;
  }
  if (Object.keys(data).length === 0) return err("Niente da salvare");

  try {
    await db.menuRecipe.update({ where: { menuId_recipeId: { menuId, recipeId } }, data });
  } catch {
    return err("Ricetta non presente nel menù", 404);
  }

  revalidateMenus();
  return ok({ recipeId, saved: true });
}
