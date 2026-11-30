/**
 * Statistiche di Gestione (`/admin/statistiche`, 13.3), una sola query per la pagina (periodo «Tutto»)
 * e per `GET /api/admin/stats?from=&to=` (cambio periodo). Mai cachate: dati admin.
 * - categorie, tag, ingredienti: ricette **aggiunte** nel periodo (`Recipe.createdAt`), veloci escluse;
 * - cotture: eventi `CookLog` nel periodo; senza periodo il contatore storico `cookCount`
 *   (le cotture prima della tabella CookLog vivono solo lì);
 * - voti degli ospiti: recensioni arrivate nel periodo; «più apprezzati» = media più alta con almeno 2 voti.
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

export interface StatsData {
  totals: { cooks: number; recipes: number; reviews: number; avg: number | null };
  topCooked: StatItem[];
  topRated: StatItem[];
  topIngredients: StatItem[];
  topCategories: StatItem[];
  topTags: StatItem[];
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

  const [categories, catCounts, tags, tagCounts, ingredients, recipes, reviewAgg, ratedRaw, cooked] = await Promise.all([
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
  ]);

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
  };
}
