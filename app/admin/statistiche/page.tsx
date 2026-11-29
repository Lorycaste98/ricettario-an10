import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ds/PageHeader";
import ChartsSection from "@/components/admin/ChartsSection";

export const metadata: Metadata = { title: "Statistiche — Ricettario" };

/**
 * Statistiche (13.3): i grafici che prima stavano nell'hub `/admin` (cotture, ingredienti più usati,
 * categorie, tag, per periodo). Si aprono dal menù «Altro» dell'hub e dalla sotto-navigazione.
 */
export default async function StatistichePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  // Nomi esclusi dai grafici (gestibili dalla pagina Ingredienti)
  const excludedNames = await db.ingredientMaster
    .findMany({ where: { excludedFromStats: true }, select: { name: true } })
    .then((rows) => rows.map((r) => r.name));

  const [topCookedRaw, topIngredientsRaw, categoriesRaw, tagsRaw] = await Promise.all([
    db.recipe.findMany({
      where: { cookCount: { gt: 0 } },
      orderBy: { cookCount: "desc" },
      take: 15,
      select: { id: true, name: true, cookCount: true },
    }),
    db.ingredient.groupBy({
      by: ["name"],
      where: { name: { notIn: excludedNames } },
      _count: { name: true },
      orderBy: { _count: { name: "desc" } },
      take: 15,
    }),
    db.category.findMany({
      select: { name: true, color: true, _count: { select: { recipes: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.tag.findMany({ select: { name: true, _count: { select: { recipes: true } } }, orderBy: { name: "asc" } }),
  ]);

  const topCooked = topCookedRaw.map((r) => ({ name: r.name, value: r.cookCount }));
  const topIngredients = topIngredientsRaw.map((i) => ({ name: i.name, value: i._count.name }));
  const topCategories = categoriesRaw
    .map((c) => ({ name: c.name, value: c._count.recipes, color: c.color }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 15);
  const topTags = tagsRaw
    .map((t) => ({ name: t.name, value: t._count.recipes }))
    .filter((t) => t.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 15);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Statistiche" meta="Cotture, ingredienti, categorie e tag" />
      <ChartsSection topCategories={topCategories} topTags={topTags} topCooked={topCooked} topIngredients={topIngredients} />
    </div>
  );
}
