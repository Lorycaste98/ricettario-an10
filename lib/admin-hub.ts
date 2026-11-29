/**
 * Dati dell'hub «dietro le quinte» (`/admin`, mockup `docs/design/schermate/7-hub-admin-v2.html`):
 * «Da fare» (compare solo ciò che va sistemato), «Novità» (recensioni e cotture recenti) e il menù
 * dopo il prossimo. I numeri dell'archivio restano in `admin-overview.ts`. Mai cachati: dati admin.
 */
import "server-only";
import { db } from "@/lib/db";

export interface HubTodo {
  key: "ricette" | "menu-non-pronti" | "foglio-ospiti" | "ingredienti";
  count: number;
  /** riga sotto il titolo (un esempio concreto) */
  hint: string;
  href: string;
}

export type HubNewsItem =
  | {
      kind: "review";
      id: number;
      at: string;
      rating: number;
      recipe: string;
      recipeId: number | null;
      who: string;
      menu: string | null;
      comment: string | null;
    }
  | { kind: "cook"; id: number; at: string; recipe: string; recipeId: number; total: number };

export interface HubData {
  todos: HubTodo[];
  news: HubNewsItem[];
  /** date delle ultime recensioni (ISO), per contare nel browser quelle nuove dall'ultima visita */
  reviewDates: string[];
  after: { id: number; name: string; date: string } | null;
}

/** Chiave per trovare gli ingredienti forse doppi: minuscole, senza accenti né punteggiatura né «tipo» */
function dupKey(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\btipo\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const fmtDay = (d: Date) => d.toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "UTC" });

export async function getHubData(nextMenuId: number | null): Promise<HubData> {
  const since = new Date(Date.now() - 36 * 3600_000);
  const [hiddenRecipes, oldestHidden, upcoming, masters, reviews, cooks] = await Promise.all([
    db.recipe.count({ where: { quick: false, published: false } }),
    db.recipe.findFirst({ where: { quick: false, published: false }, orderBy: { createdAt: "asc" }, select: { name: true } }),
    db.menu.findMany({
      where: { date: { gte: since } },
      orderBy: { date: "asc" },
      select: { id: true, name: true, date: true, published: true, guestCard: { select: { menuId: true } } },
    }),
    db.ingredientMaster.findMany({ select: { name: true } }),
    db.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        createdAt: true,
        rating: true,
        nickname: true,
        comment: true,
        recipe: { select: { id: true, name: true, quick: true } },
        menu: { select: { name: true } },
      },
    }),
    db.cookLog.findMany({
      orderBy: { cookedAt: "desc" },
      take: 4,
      select: { id: true, cookedAt: true, recipe: { select: { id: true, name: true, cookCount: true } } },
    }),
  ]);

  const todos: HubTodo[] = [];
  const notReady = upcoming.filter((m) => !m.published);
  if (notReady.length)
    todos.push({
      key: "menu-non-pronti",
      count: notReady.length,
      hint: `${notReady[0].name}${notReady[0].date ? ` · ${fmtDay(notReady[0].date)}` : ""}`,
      href: `/menu/${notReady[0].id}`,
    });
  const noSheet = upcoming.filter((m) => !m.guestCard);
  if (noSheet.length)
    todos.push({
      key: "foglio-ospiti",
      count: noSheet.length,
      hint: `${noSheet[0].name}${noSheet[0].date ? ` · ${fmtDay(noSheet[0].date)}` : ""}`,
      href: `/menu/${noSheet[0].id}`,
    });
  if (hiddenRecipes)
    todos.push({
      key: "ricette",
      count: hiddenRecipes,
      hint: oldestHidden ? `la più vecchia: ${oldestHidden.name}` : "da completare prima di mostrarle",
      href: "/admin/ricette?mostra=non-pronte",
    });
  const groups = new Map<string, string[]>();
  for (const { name } of masters) {
    const k = dupKey(name);
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), name]);
  }
  const dups = [...groups.values()].filter((g) => g.length > 1);
  if (dups.length)
    todos.push({
      key: "ingredienti",
      count: dups.length,
      hint: `${dups[0].slice(0, 2).map((n) => `«${n}»`).join(" e ")}: da unire in uno`,
      href: "/admin/ingredienti",
    });

  const news: HubNewsItem[] = [
    ...reviews.slice(0, 5).map(
      (r): HubNewsItem => ({
        kind: "review",
        id: r.id,
        at: r.createdAt.toISOString(),
        rating: r.rating,
        recipe: r.recipe.name,
        recipeId: r.recipe.quick ? null : r.recipe.id,
        who: r.nickname,
        menu: r.menu?.name ?? null,
        comment: r.comment,
      })
    ),
    ...cooks.map(
      (c): HubNewsItem => ({
        kind: "cook",
        id: c.id,
        at: c.cookedAt.toISOString(),
        recipe: c.recipe.name,
        recipeId: c.recipe.id,
        total: c.recipe.cookCount,
      })
    ),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  const afterIdx = nextMenuId == null ? -1 : upcoming.findIndex((m) => m.id === nextMenuId);
  const afterMenu = afterIdx >= 0 ? upcoming[afterIdx + 1] : undefined;

  return {
    todos,
    news,
    reviewDates: reviews.map((r) => r.createdAt.toISOString()),
    after: afterMenu?.date ? { id: afterMenu.id, name: afterMenu.name, date: afterMenu.date.toISOString() } : null,
  };
}
