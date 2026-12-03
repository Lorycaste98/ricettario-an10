/**
 * GET /api/admin/stats?from=YYYY-MM-DD&to=YYYY-MM-DD — statistiche di Gestione per periodo
 * (cambio periodo nella pagina `/admin/statistiche`). Calcolo in `lib/admin-stats.ts`. Solo admin.
 */
import { type NextRequest } from "next/server";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/session";
import { dateRange, getStats } from "@/lib/admin-stats";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin();
  if (guard) return guard;
  const { searchParams } = new URL(req.url);
  return ok(await getStats(dateRange(searchParams.get("from"), searchParams.get("to"))));
}
