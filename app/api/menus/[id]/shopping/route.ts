/**
 * GET /api/menus/[id]/shopping — spunte «comprato» della lista spesa del menù (admin).
 *   `{ keys, saved }`: `saved` = false se il menù non ha ancora una riga (il client ci carica le
 *   spunte rimaste nel dispositivo, una volta sola: vedi lib/shopping-checked.ts).
 * PUT /api/menus/[id]/shopping — sostituisce le spunte (`{ keys: string[] }`, admin).
 *
 * Admin-only e non cachato: nessun `revalidateMenus()`. Se la tabella `MenuShoppingCheck` manca
 * (migrazione non applicata) GET e PUT rispondono 503 e il client resta sul dispositivo.
 */

import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

const MAX_KEYS = 2000;
const MAX_KEY_LEN = 300;

export async function GET(_req: NextRequest, { params }: Params) {
  const guard = await requireAdmin();
  if (guard) return guard;

  const { id } = await params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId)) return err("ID non valido", 400);

  try {
    const row = await db.menuShoppingCheck.findUnique({ where: { menuId }, select: { keys: true } });
    return ok({ keys: row?.keys ?? [], saved: !!row });
  } catch {
    return err("Spunte non disponibili", 503);
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  const guard = await requireAdmin();
  if (guard) return guard;

  const { id } = await params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId)) return err("ID non valido", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err("Body JSON non valido");
  }
  const raw = (body as { keys?: unknown }).keys;
  if (!Array.isArray(raw) || raw.length > MAX_KEYS || !raw.every((k) => typeof k === "string" && k.length > 0 && k.length <= MAX_KEY_LEN)) {
    return err("Payload non valido: atteso keys (string[])");
  }
  const keys = [...new Set(raw as string[])];

  const menu = await db.menu.findUnique({ where: { id: menuId }, select: { id: true } });
  if (!menu) return err("Menu non trovato", 404);

  try {
    await db.menuShoppingCheck.upsert({ where: { menuId }, create: { menuId, keys }, update: { keys } });
    return ok({ saved: true });
  } catch {
    return err("Spunte non disponibili", 503);
  }
}
