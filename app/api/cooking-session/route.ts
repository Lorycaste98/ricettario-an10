/**
 * GET/PUT /api/cooking-session — «Sto cucinando» dell'admin loggato (`AdminCookingSession`, una riga
 * per account): ricette in corso, timer e dosi ricalcolate, nella stessa forma del localStorage
 * (`{ recipes, timers }`, vedi `lib/cooking-session.ts`, che la rilegge con i suoi controlli).
 * PUT sostituisce tutto (il client manda sempre lo stato completo). GET senza riga →
 * `{ data: null, saved: false }`: il client allora carica quello che ha sul dispositivo.
 * Tabella mancante (migrazione non applicata) → 503 e il client resta sul dispositivo.
 */

import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { getSession } from "@/lib/session";

const MAX_BYTES = 256 * 1024;

export async function GET() {
  const session = await getSession();
  if (!session) return err("Non autorizzato", 401);
  try {
    const row = await db.adminCookingSession.findUnique({ where: { adminId: session.adminId }, select: { data: true } });
    return ok({ data: row?.data ?? null, saved: !!row });
  } catch {
    return err("Sessione di cucina non disponibile", 503);
  }
}

export async function PUT(req: Request) {
  const session = await getSession();
  if (!session) return err("Non autorizzato", 401);

  let text: string;
  try {
    text = await req.text();
  } catch {
    return err("Body non valido");
  }
  if (text.length > MAX_BYTES) return err("Dati troppo grandi", 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return err("JSON non valido");
  }
  const data = (body as { data?: unknown })?.data as { recipes?: unknown; timers?: unknown } | undefined;
  if (!data || typeof data !== "object" || !Array.isArray(data.recipes) || !Array.isArray(data.timers)) {
    return err("Dati non validi: attesi recipes e timers");
  }
  if (data.recipes.length > 50 || data.timers.length > 200) return err("Troppe voci");
  const value = { recipes: data.recipes, timers: data.timers } as Prisma.InputJsonValue;

  try {
    await db.adminCookingSession.upsert({
      where: { adminId: session.adminId },
      create: { adminId: session.adminId, data: value },
      update: { data: value },
    });
    return ok({ ok: true });
  } catch {
    return err("Sessione di cucina non disponibile", 503);
  }
}
