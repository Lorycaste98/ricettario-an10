/**
 * Statistiche di Gestione (`/admin/statistiche`, 13.3), una sola query per la pagina (periodo «Tutto»)
 * e per `GET /api/admin/stats?from=&to=` (cambio periodo). Mai cachate: dati admin.
 * - categorie, tag, ingredienti: ricette **aggiunte** nel periodo (`Recipe.createdAt`), veloci escluse;
 * - cotture: eventi `CookLog` nel periodo; senza periodo il contatore storico `cookCount`
 *   (le cotture prima della tabella CookLog vivono solo lì);
 * - voti degli ospiti: recensioni arrivate nel periodo; «più apprezzati» = media più alta con almeno 2 voti;
 * - grafici (`StatsCharts`): cotture e voti **per mese** (mesi vuoti compresi, al massimo gli ultimi 24),
 *   quanti voti per ogni numero da 1 a 10, voto medio di ogni menù con la sua data, cotture per
 *   giorno della settimana; ricette **mai cucinate** (sempre tutte, il periodo non c'entra).
 */
import "server-only";
import { db } from "@/lib/db";

export interface StatItem {
  name: string;
  value: number;
  /** colore della categoria (solo categorie) */
  color?: string;
  /** link alla ricetta (cotture, voti) */
  href?: string;
  /** testo sotto il nome (voti: «8 voti») */
  note?: string;
}

export interface MonthPoint {
  /** «YYYY-MM» */
  month: string;
  cooks: number;
  reviews: number;
  avg: number | null;
}

export interface MenuScore {
  id: number;
  name: string;
  /** ISO, giorno del menù (o del primo voto se il menù non ha data) */
  date: string;
  avg: number;
  count: number;
}

export interface StatsData {
  totals: { cooks: number; recipes: number; reviews: number; avg: number | null };
  topCooked: StatItem[];
  topRated: StatItem[];
  topIngredients: StatItem[];
  topCategories: StatItem[];
  topTags: StatItem[];
  months: MonthPoint[];
  /** indice 0 = voto 1 … indice 9 = voto 10 */
  ratingDist: number[];
  menuScores: MenuScore[];
  /** cotture per giorno della settimana, indice 0 = lunedì */
  weekdays: number[];
  /** ricette pronte mai cucinate, le più vecchie prima (`total` = quante sono) */
  neverCooked: { items: StatItem[]; total: number };
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** Mesi da `from` a `to` compresi, al massimo gli ultimi 24 */
function monthSpan(from: Date, to: Date) {
  const out: string[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), 1);
  while (d <= to) {
    out.push(monthKey(d));
    d.setMonth(d.getMonth() + 1);
  }
  return out.slice(-24);
}

const TAKE = 15;

/** Intervallo da query string (to inclusivo a fine giornata); null = tutto */
export function dateRange(fromStr: string | null, toStr: string | null) {
  const range: { gte?: Date; lte?: Date } = {};
  if (fromStr) {
    const from = new Date(fromStr);
    if (!Number.isNaN(from.getTime())) {
      from.setHours(0, 0, 0, 0);
      range.gte = from;
    }
  }
  if (toStr) {
    const to = new Date(toStr);
    if (!Number.isNaN(to.getTime())) {
      to.setHours(23, 59, 59, 999);
      range.lte = to;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

export async function getStats(range: { gte?: Date; lte?: Date } | null): Promise<StatsData> {
  const recipeWhere = { quick: false, ...(range ? { createdAt: range } : {}) };
  const excluded = await db.ingredientMaster
    .findMany({ where: { excludedFromStats: true }, select: { name: true } })
    .then((rows) => rows.map((r) => r.name));

  const [categories, catCounts, tags, tagCounts, ingredients, recipes, reviewAgg, ratedRaw, cooked, logDates, reviewRows, never, neverTotal] = await Promise.all([
    db.category.findMany({ select: { id: true, name: true, color: true } }),
    db.recipeCategory.groupBy({ by: ["categoryId"], where: { recipe: recipeWhere }, _count: { categoryId: true } }),
    db.tag.findMany({ select: { id: true, name: true } }),
    db.recipeTag.groupBy({ by: ["tagId"], where: { recipe: recipeWhere }, _count: { tagId: true } }),
    db.ingredient.groupBy({
      by: ["name"],
      where: { name: { notIn: excluded }, recipe: recipeWhere },
      _count: { name: true },
      orderBy: { _count: { name: "desc" } },
      take: TAKE,
    }),
    db.recipe.count({ where: recipeWhere }),
    db.review.aggregate({ where: range ? { createdAt: range } : undefined, _count: { _all: true }, _avg: { rating: true } }),
    db.review.groupBy({
      by: ["recipeId"],
      where: range ? { createdAt: range } : undefined,
      _count: { recipeId: true },
      _avg: { rating: true },
    }),
    range
      ? db.cookLog.groupBy({
          by: ["recipeId"],
          where: { cookedAt: range },
          _count: { recipeId: true },
          orderBy: { _count: { recipeId: "desc" } },
        })
      : db.recipe
          .findMany({ where: { cookCount: { gt: 0 } }, orderBy: { cookCount: "desc" }, select: { id: true, cookCount: true } })
          .then((rows) => rows.map((r) => ({ recipeId: r.id, _count: { recipeId: r.cookCount } }))),
    db.cookLog.findMany({ where: range ? { cookedAt: range } : undefined, select: { cookedAt: true } }),
    db.review.findMany({
      where: range ? { createdAt: range } : undefined,
      select: { createdAt: true, rating: true, menu: { select: { id: true, name: true, date: true } } },
    }),
    db.recipe.findMany({
      where: { quick: false, published: true, cookCount: 0 },
      orderBy: { createdAt: "asc" },
      take: TAKE,
      select: { id: true, name: true, createdAt: true },
    }),
    db.recipe.count({ where: { quick: false, published: true, cookCount: 0 } }),
  ]);

  const weekdays = Array.from({ length: 7 }, () => 0);
  // giorno nel fuso del cuoco (il server è in UTC: una cottura alle 00:30 è del giorno dopo)
  const wd = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Rome" });
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  for (const l of logDates) weekdays[WD.indexOf(wd.format(l.cookedAt))]++;

  // ── andamento per mese ──
  const firstSeen = [...logDates.map((l) => l.cookedAt), ...reviewRows.map((r) => r.createdAt)].reduce<Date | null>(
    (min, d) => (!min || d < min ? d : min),
    null
  );
  const start = range?.gte ?? firstSeen ?? new Date();
  const end = range?.lte && range.lte < new Date() ? range.lte : new Date();
  const months: MonthPoint[] = monthSpan(start, end).map((month) => ({ month, cooks: 0, reviews: 0, avg: null }));
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const sums = new Map<string, number>();
  for (const l of logDates) {
    const m = byMonth.get(monthKey(l.cookedAt));
    if (m) m.cooks++;
  }
  for (const r of reviewRows) {
    const k = monthKey(r.createdAt);
    const m = byMonth.get(k);
    if (!m) continue;
    m.reviews++;
    sums.set(k, (sums.get(k) ?? 0) + r.rating);
  }
  for (const m of months) if (m.reviews) m.avg = Math.round(((sums.get(m.month) ?? 0) / m.reviews) * 10) / 10;

  // ── distribuzione dei voti e voto per menù ──
  const ratingDist = Array.from({ length: 10 }, () => 0);
  const perMenu = new Map<number, { name: string; date: Date; sum: number; count: number }>();
  for (const r of reviewRows) {
    if (r.rating >= 1 && r.rating <= 10) ratingDist[r.rating - 1]++;
    if (!r.menu) continue;
    const cur = perMenu.get(r.menu.id) ?? { name: r.menu.name, date: r.menu.date ?? r.createdAt, sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count++;
    perMenu.set(r.menu.id, cur);
  }
  const menuScores: MenuScore[] = [...perMenu.entries()]
    .map(([id, m]) => ({ id, name: m.name, date: m.date.toISOString(), avg: Math.round((m.sum / m.count) * 10) / 10, count: m.count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const rated = ratedRaw
    .filter((r) => r._count.recipeId >= 2 && r._avg.rating != null)
    .sort((a, b) => (b._avg.rating ?? 0) - (a._avg.rating ?? 0) || b._count.recipeId - a._count.recipeId)
    .slice(0, TAKE);
  const ids = [...new Set([...cooked.slice(0, TAKE).map((c) => c.recipeId), ...rated.map((r) => r.recipeId)])];
  const names = new Map(
    (await db.recipe.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, quick: true } })).map((r) => [r.id, r])
  );
  const link = (id: number) => (names.get(id)?.quick ? undefined : `/ricette/${id}`);

  const catMap = new Map(catCounts.map((c) => [c.categoryId, c._count.categoryId]));
  const tagMap = new Map(tagCounts.map((t) => [t.tagId, t._count.tagId]));
  const byValue = (a: StatItem, b: StatItem) => b.value - a.value || a.name.localeCompare(b.name, "it");

  return {
    totals: {
      cooks: cooked.reduce((s, c) => s + c._count.recipeId, 0),
      recipes,
      reviews: reviewAgg._count._all,
      avg: reviewAgg._avg.rating,
    },
    topCooked: cooked.slice(0, TAKE).map((c) => ({ name: names.get(c.recipeId)?.name ?? "—", value: c._count.recipeId, href: link(c.recipeId) })),
    topRated: rated.map((r) => ({
      name: names.get(r.recipeId)?.name ?? "—",
      value: Math.round((r._avg.rating ?? 0) * 10) / 10,
      note: `${r._count.recipeId} voti`,
      href: link(r.recipeId),
    })),
    topIngredients: ingredients.map((i) => ({ name: i.name, value: i._count.name })),
    topCategories: categories
      .map((c) => ({ name: c.name, value: catMap.get(c.id) ?? 0, color: c.color }))
      .filter((c) => c.value > 0)
      .sort(byValue)
      .slice(0, TAKE),
    topTags: tags
      .map((t) => ({ name: t.name, value: tagMap.get(t.id) ?? 0 }))
      .filter((t) => t.value > 0)
      .sort(byValue)
      .slice(0, TAKE),
    months,
    ratingDist,
    menuScores,
    weekdays,
    neverCooked: {
      total: neverTotal,
      items: never.map((r) => ({
        name: r.name,
        value: 0,
        href: `/ricette/${r.id}`,
        note: `dal ${r.createdAt.toLocaleDateString("it-IT", { month: "short", year: "numeric", timeZone: "UTC" })}`,
      })),
    },
  };
}
