import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { MenuReviewForm } from "@/components/menu/MenuReviewForm";
import { ReviewPageHeader } from "@/components/menu/ReviewPageHeader";

type Params = { params: Promise<{ token: string }> };

export const metadata: Metadata = { title: "Vota il menù — Ricettario AN10", robots: { index: false, follow: false } };

/**
 * Pagina pubblica «vota le ricette del menù» (link mandato agli ospiti, quasi sempre da WhatsApp e
 * quindi dal telefono). **Fuori dalla cornice** (`BARE_ROUTE` in `AppShell`, come `/ospiti`):
 * niente navigazione né fila «Sto cucinando», solo la testata col logo che si disegna all'arrivo
 * e il form.
 */
export default async function RecensisciMenuPage({ params }: Params) {
  const { token } = await params;

  const menu = await db.menu.findUnique({
    where: { reviewToken: token },
    select: {
      id: true,
      name: true,
      recipes: {
        select: { order: true, recipe: { select: { id: true, name: true, photo: true } } },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!menu) notFound();

  const recipes = menu.recipes.map((mr) => mr.recipe);

  return (
    <div className="ds min-h-dvh bg-blu-50 text-blu-950">
      <ReviewPageHeader name={menu.name} />
      <div className="mx-auto w-full max-w-xl px-3 pt-4">
        <MenuReviewForm token={token} recipes={recipes} />
      </div>
    </div>
  );
}
