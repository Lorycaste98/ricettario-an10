import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { db } from "@/lib/db";
import { flattenRecipe } from "@/lib/api";
import { getMenuDetail } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { reviewShare } from "@/lib/review-share";
import { formatMinutes, formatServings } from "@/lib/types";
import { resolveServeAt, computeStart, startLabel } from "@/lib/cook-schedule";
import type { Metadata } from "next";
import { AlarmClock, ChevronRight, Clock, Users } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { ViewerImage } from "@/components/ui/ViewerImage";
import { PageHeader } from "@/components/ds/PageHeader";
import { GuestRatingTag, QuickRecipeTag, Tag } from "@/components/ds/Tag";
import { NoPhoto } from "@/components/recipe/NoPhoto";
import { CategoryLabel } from "@/components/recipe/CardCategory";
import { PotIcon } from "@/components/icons";
import { An10MenuMark } from "@/components/brand/An10MenuMark";
import { MenuShoppingList } from "@/components/menu/MenuShoppingList";
import { MenuCosts } from "@/components/menu/MenuCosts";
import { MenuNotesCard } from "@/components/menu/MenuNotesCard";
import { MenuNoteQuickLink } from "@/components/menu/MenuNoteQuickLink";
import { ShareReviewLink } from "@/components/menu/ShareReviewLink";
import { MenuReceivedReviews } from "@/components/menu/MenuReceivedReviews";
import { MenuAdminBar } from "./MenuAdminBar";

type Params = { params: Promise<{ id: string }> };

/**
 * Titolo e anteprima del link (02/12/2026): per i menù pronti nome + «sabato 26 dicembre · ore 20:00
 * · 10 piatti» (immagine in `opengraph-image.tsx`); non pronti: solo il titolo e `noindex`.
 */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const menu = await db.menu.findUnique({
    where: { id: Number(id) || 0 },
    select: { name: true, published: true, date: true, servingTime: true, _count: { select: { recipes: true } } },
  });
  if (!menu) return { title: "Menù — Ricettario" };
  // non pronto: al visitatore nemmeno il nome nel titolo della scheda (prima trapelava)
  if (!menu.published && !(await getSession())) return { title: "Menù non trovato", robots: { index: false, follow: false } };
  const title = `${menu.name} — Ricettario`;
  if (!menu.published) return { title, robots: { index: false, follow: false } };
  const day = menu.date ? new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long" }).format(menu.date) : "";
  const n = menu._count.recipes;
  const description = [day, menu.servingTime && `ore ${menu.servingTime}`, `${n} ${n === 1 ? "piatto" : "piatti"}`].filter(Boolean).join(" · ");
  return {
    title,
    description,
    openGraph: { title: menu.name, description, type: "article" },
    twitter: { card: "summary_large_image", title: menu.name, description },
  };
}

export default async function MenuDetailPage({ params }: Params) {
  const { id } = await params;
  const menuId = Number(id);
  if (isNaN(menuId)) notFound();

  const session = await getSession();
  // Visitatore: dettaglio servito dalla cache (filtrato sulle ricette pubblicate); admin: fresco
  const menu = await getMenuDetail(menuId, !!session);
  if (!menu) notFound();

  const formattedDate = menu.date
    ? new Date(menu.date).toLocaleDateString("it-IT", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  // Istante di servizio (data + ora opzionale): base per il countdown "quando iniziare"
  const serve = resolveServeAt(menu.date, menu.servingTime);

  // Link + QR di recensione (solo admin): generati server-side, mai inviati ai visitatori
  const share = session ? await reviewShare(menu.reviewToken) : null;
  const reviewUrl = share?.url ?? null;
  const reviewQr = share?.qrDataUrl ?? null;

  const recipes = menu.recipes as {
    order: number;
    servings: number | null;
    recipe: ReturnType<typeof flattenRecipe>;
  }[];
  const pdf = {
    id: menu.id,
    people: menu.people,
    name: menu.name,
    description: menu.description,
    date: menu.date,
    servingTime: menu.servingTime,
    photo: menu.photo,
    // Tutte le ricette in ordine di menù: le "veloci" compaiono solo nell'elenco della
    // copertina (non hanno dettaglio: GET /api/recipes/[id] → 404)
    recipes: recipes.map((mr) => ({ id: mr.recipe.id, name: mr.recipe.name, quick: mr.recipe.quick })),
  };
  const meta = [
    formattedDate,
    menu.servingTime ? `servizio alle ${menu.servingTime}` : null,
    menu.people != null ? `${menu.people} persone` : null,
    `${menu._count.recipes} ${menu._count.recipes === 1 ? "ricetta" : "ricette"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="cx-page flex flex-col gap-4">
      <PageHeader
        back={<BackLink href="/menu" label="Tutti i menù" />}
        thumb={
          menu.photo ? (
            <div className="relative size-full">
              <ViewerImage
                photos={[menu.photo]}
                src={menu.photo}
                alt={menu.name}
                className="object-cover"
                sizes="64px"
                priority
              />
            </div>
          ) : (
            // menù senza foto: il marchio dei menù (il «10» del logo con la cloche per cappello), come nella card 8.5
            <div className="flex size-full items-center justify-center bg-white text-blu-800 ring-1 ring-blu-150 ring-inset">
              <An10MenuMark className="w-[52%]" />
            </div>
          )
        }
        title={menu.name}
        meta={meta}
        actions={
          <MenuAdminBar menuId={menu.id} published={menu.published} pdf={pdf} />
        }
      />

      {/* Azioni di lavoro (solo admin): una sola arancio per zona */}
      {session && (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/menu/${menu.id}/cucina`}
            className="inline-flex h-(--h-btn) items-center gap-[0.45em] rounded-ctl bg-arancio-pieno px-[1.05em] font-semibold text-white hover:bg-arancio-scuro [&_svg]:size-[1.15em]"
          >
            <PotIcon aria-hidden /> Modalità cucina
          </Link>
          {reviewUrl && reviewQr && (
            <span className="cx-hide contents">
            <ShareReviewLink
              url={reviewUrl}
              qrDataUrl={reviewQr}
              menuName={menu.name}
            />
            </span>
          )}
        </div>
      )}

      {session && menu.notes && (
        <div className="cx-hide">
          <MenuNoteQuickLink note={menu.notes} targetId="note-menu" />
        </div>
      )}

      {/* Corpo: ricette + spesa · da 1000px colonna laterale con foto, costi e note */}
      <div
        className={
          session || menu.photo
            ? "cx-one grid items-start gap-(--gap) @min-[1000px]:grid-cols-[1fr_clamp(18rem,32cqi,25rem)]"
            : "grid gap-(--gap) @min-[1000px]:max-w-[52rem]"
        }
      >
        <div className="flex min-w-0 flex-col gap-(--gap)">
          {menu.description && (
            <p className="text-[0.9375rem] leading-relaxed text-pretty whitespace-pre-line">
              {menu.description}
            </p>
          )}

          <section
            className="flex flex-col gap-2"
            aria-labelledby="ricette-menu"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="ricette-menu"
                className="text-(length:--fs-sec) font-bold"
              >
                Le ricette
              </h2>
              {menu.avgRating !== null && (
                <span className="cx-hide">
                  <GuestRatingTag
                    value={menu.avgRating}
                    count={menu._count.reviews}
                  />
                </span>
              )}
            </div>
            <ol className="flex flex-col overflow-hidden rounded-card border border-blu-150 bg-white">
              {recipes.map(({ order, servings, recipe }) => {
                const totalTime = (recipe.prep ?? 0) + (recipe.cook ?? 0);
                const effectiveServings = servings ?? recipe.servings;
                const startInfo = serve
                  ? computeStart(recipe, serve.serveAt)
                  : null;
                const content = (
                  <>
                    <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-blu-120 text-[0.8125rem] font-bold text-blu-800">
                      {order + 1}
                    </span>
                    <span className="cx-hide relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-ctl">
                      {recipe.photo ? (
                        <Image
                          src={recipe.photo}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="48px"
                        />
                      ) : (
                        <NoPhoto logo="w-1/2" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-blu-950 group-hover:text-blu-700">
                          {recipe.name}
                        </span>
                        {recipe.quick && <QuickRecipeTag />}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-(length:--fs-meta) text-grigio">
                        {/* 6.13 · etichetta di categoria piccola (prima era un pallino, 02/12/2026) */}
                        <CategoryLabel cats={recipe.categories} className="text-[0.75rem]" />
                        {totalTime > 0 && (
                          <span className="tabular flex items-center gap-1">
                            <Clock className="size-3.5" aria-hidden />{" "}
                            {formatMinutes(totalTime)}
                          </span>
                        )}
                        {effectiveServings && (
                          <span
                            className={
                              servings != null
                                ? "flex items-center gap-1 font-semibold text-arancio-scuro"
                                : "flex items-center gap-1"
                            }
                            title={
                              servings != null
                                ? "Porzioni impostate per questo menù"
                                : undefined
                            }
                          >
                            <Users className="size-3.5" aria-hidden />
                            {formatServings(
                              effectiveServings,
                              recipe.servingsUnit,
                            )}
                          </span>
                        )}
                        {recipe.avgRating !== null && (
                          <span className="cx-hide">
                            <GuestRatingTag value={recipe.avgRating} />
                          </span>
                        )}
                        {startInfo && serve && (
                          <Tag tone="wait" icon={<AlarmClock />}>
                            {startLabel(startInfo, serve.hasTime)}
                          </Tag>
                        )}
                      </span>
                    </span>
                    {!recipe.quick && (
                      <ChevronRight
                        className="size-4 shrink-0 text-blu-250"
                        aria-hidden
                      />
                    )}
                  </>
                );
                const cls = "flex items-center gap-3 px-3 py-2.5";
                return (
                  <li
                    key={recipe.id}
                    className="border-b border-blu-150 last:border-b-0"
                  >
                    {recipe.quick ? (
                      <div className={cls}>{content}</div>
                    ) : (
                      <Link
                        href={`/ricette/${recipe.id}`}
                        className={`group ${cls} hover:bg-blu-50`}
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          {session && (
            <MenuShoppingList
              menuId={menu.id}
              items={menu.shoppingList ?? []}
              extraItems={menu.extraItems}
              groceryCost={menu.groceryCost}
            />
          )}
        </div>

        {(session || menu.photo) && (
          // vista compatta: foto, costi e note spariscono (.cx-hide)
          <aside className="cx-hide flex min-w-0 flex-col gap-(--gap)">
            {menu.photo && (
              <div className="relative hidden aspect-4/3 overflow-hidden rounded-card bg-blu-100 @min-[1000px]:block">
                <ViewerImage
                  photos={[menu.photo]}
                  src={menu.photo}
                  alt={menu.name}
                  className="object-cover"
                  sizes="25rem"
                />
              </div>
            )}
            {session && (
              <MenuCosts
                menuId={menu.id}
                people={menu.people}
                groceryCost={menu.groceryCost}
                laborHours={menu.laborHours}
                laborRate={menu.laborRate}
                markupPercent={menu.markupPercent}
                costs={menu.costs}
              />
            )}
            {session && (
              <div id="note-menu" className="scroll-mt-24">
                <MenuNotesCard menuId={menu.id} initial={menu.notes} />
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Recensioni ricevute tramite il link di recensione (solo admin) */}
      {session && (
        <div className="cx-hide">
          <MenuReceivedReviews
            initialReviews={menu.recipeReviews}
            avgRating={menu.avgRating}
          />
        </div>
      )}
    </article>
  );
}
