import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { guestMenuData, storedGuestCard } from "@/lib/guest-menu";
import { defaultGuestCard, unassignedRecipes } from "@/lib/menu-guest-card";
import { db } from "@/lib/db";
import { MenuReviewForm, type ReviewGroup } from "@/components/menu/MenuReviewForm";
import { ReviewPageHeader } from "@/components/menu/ReviewPageHeader";

type Params = { params: Promise<{ token: string }> };

export const metadata: Metadata = { title: "Vota il menù — Ricettario AN10", robots: { index: false, follow: false } };

/**
 * Pagina pubblica «vota le ricette del menù» (link mandato agli ospiti, quasi sempre da WhatsApp e
 * quindi dal telefono). **Fuori dalla cornice** (`BARE_ROUTE` in `AppShell`, come `/ospiti`):
 * niente navigazione né fila «Sto cucinando», solo la testata col logo che si disegna all'arrivo
 * e il form. I piatti sono **raggruppati per portata** come nel foglio «Per gli ospiti» (salvato o
 * proposto dalle categorie): prima le portate, in fondo «Altri piatti» (senza portata o nascosti dal foglio).
 */
export default async function RecensisciMenuPage({ params }: Params) {
  const { token } = await params;
  const data = await guestMenuData({ reviewToken: token });
  if (!data) notFound();
  const { menu, recipes, theme } = data;

  const [{ card }, photos] = await Promise.all([
    storedGuestCard(menu.id, recipes, theme),
    db.recipe.findMany({ where: { id: { in: recipes.map((r) => r.id) } }, select: { id: true, photo: true } }),
  ]);
  const sheet = card ?? defaultGuestCard(recipes, theme);
  const photoOf = new Map(photos.map((p) => [p.id, p.photo]));
  const option = (id: number) => {
    const r = recipes.find((x) => x.id === id);
    return r ? { id: r.id, name: r.name, photo: photoOf.get(r.id) ?? null } : null;
  };
  const hidden = new Set(sheet.hidden);
  const courses = sheet.courses
    .map((c) => ({
      name: c.name.trim() || null,
      recipes: c.items.flatMap((i) => (i.type === "recipe" ? [option(i.recipeId)].filter((o) => o != null) : [])),
    }))
    .filter((g) => g.recipes.length > 0);
  // piatti senza portata e nascosti dal foglio: in fondo, sotto «Altri piatti» (in cima senza titolo
  // sembravano un errore); se non c'è nessuna portata restano un solo elenco senza titolo
  const others = [
    ...unassignedRecipes(sheet, recipes).map((r) => option(r.id)!),
    ...[...hidden].map(option).filter((o) => o != null),
  ];
  const groups: ReviewGroup[] = [...courses, ...(others.length ? [{ name: courses.length ? "Altri piatti" : null, recipes: others }] : [])];

  return (
    <div className="ds min-h-dvh bg-sfondo text-blu-950">
      <ReviewPageHeader name={menu.name} date={menu.date ? menu.date.toISOString() : null} />
      <div className="mx-auto w-full max-w-xl px-3 pt-4">
        <MenuReviewForm token={token} groups={groups} />
      </div>
    </div>
  );
}
