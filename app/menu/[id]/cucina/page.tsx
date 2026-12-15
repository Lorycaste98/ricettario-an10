import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { PotIcon } from "@/components/icons";
import { BackLink } from "@/components/ui/BackLink";
import { CookPlanner } from "@/components/menu/CookPlanner";
import type { Metadata } from "next";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const menu = await db.menu.findUnique({ where: { id: Number(id) }, select: { name: true } });
  return { title: menu ? `Modalità cucina — ${menu.name}` : "Modalità cucina — Ricettario" };
}

export const dynamic = "force-dynamic";

export default async function MenuCookModePage({ params }: Params) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const menuId = Number(id);
  if (isNaN(menuId)) notFound();

  const menu = await db.menu.findUnique({
    where: { id: menuId },
    select: {
      id: true,
      name: true,
      date: true,
      servingTime: true,
      recipes: {
        select: {
          order: true,
          // Inizio pianificato nella timeline (drag della barra ricetta)
          cookStartAt: true,
          // Ore fissate sui singoli passi (lib/cook-timeline.ts)
          stepPins: true,
          // Durate dei passi cambiate per questo menù
          stepMins: true,
          // Porzioni del menù (override): scalano le quantità mostrate sugli step
          servings: true,
          recipe: {
            select: {
              id: true,
              name: true,
              photo: true,
              cookCount: true,
              quick: true,
              // per la testata della card in «Sto cucinando»
              categories: { select: { category: { select: { name: true, color: true } } } },
              tags: { select: { tag: { select: { name: true } } } },
              prep: true,
              cook: true,
              servings: true,
              ingredients: {
                select: { id: true, name: true, qty: true, unit: true, optional: true },
                orderBy: { order: "asc" },
              },
              steps: {
                select: {
                  id: true, text: true, mins: true, kind: true, order: true,
                  // Ingredienti necessari al passo (+ quantità usata in quel passo):
                  // mostrati sulla card dello step corrente
                  ingredients: { select: { ingredientId: true, qty: true } },
                },
                orderBy: { order: "asc" },
              },
            },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!menu) notFound();

  const recipes = menu.recipes.map((mr) => {
    // Stesse porzioni della lista della spesa: se il menù ne imposta di diverse
    // dal default della ricetta, le quantità degli step seguono
    const base = mr.recipe.servings;
    const factor = mr.servings && base && base > 0 ? mr.servings / base : 1;
    const scale = (qty: number | null) => (qty != null ? Math.round(qty * factor * 100) / 100 : null);
    const { categories, tags, ...recipe } = mr.recipe;
    return {
      ...recipe,
      categories: categories.map((c) => c.category),
      tags: tags.map((t) => t.tag.name),
      // porzioni del menù: entrando in «Sto cucinando» la ricetta si porta dietro il ricalcolo
      scaleFactor: factor,
      ingredients: recipe.ingredients.map((i) => ({ ...i, qty: scale(i.qty) })),
      steps: recipe.steps.map(({ ingredients, ...s }) => ({
        ...s,
        // Anche le quantità del singolo passo vanno scalate, non solo i totali:
        // altrimenti il passo dichiara grammi non scalati mentre la lista spesa sì
        stepIngredients: ingredients.map((si) => ({
          ingredientId: si.ingredientId,
          qty: scale(si.qty),
        })),
      })),
      cookStartAt: mr.cookStartAt ? mr.cookStartAt.toISOString() : null,
      stepPins: mr.stepPins ?? null,
      stepMins: mr.stepMins ?? null,
    };
  });

  const serveLabel = menu.date
    ? [
        // «sab 26/12»: stessa forma dei giorni negli orari (`formatDayShort`), qui sul server in UTC
        `${new Date(menu.date).toLocaleDateString("it-IT", { weekday: "short", timeZone: "UTC" })} ${new Date(menu.date).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", timeZone: "UTC" })}`,
        menu.servingTime ? `servizio alle ${menu.servingTime}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    // La testata la disegna CookPlanner: a destra del titolo c'è la scelta «Programma | Cucina»
    <CookPlanner
      menuId={menu.id}
      menuName={menu.name}
      date={menu.date ? menu.date.toISOString() : null}
      servingTime={menu.servingTime}
      recipes={recipes}
      header={{
        back: <BackLink href={`/menu/${menu.id}`} label={menu.name} />,
        thumb: (
          <div className="flex size-full items-center justify-center bg-arancio-50 text-arancio-scuro [&>svg]:size-3/5">
            <PotIcon />
          </div>
        ),
        meta: [menu.name, serveLabel].filter(Boolean).join(" · "),
      }}
    />
  );
}
