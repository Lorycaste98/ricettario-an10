"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { PotIcon } from "@/components/icons";
import { useLocalStore } from "@/lib/local-store";
import type { HubNewsItem } from "@/lib/admin-hub";
import { HubCaption } from "@/components/admin/HubCaption";

/**
 * «Novità» dell'hub `/admin`: ultime recensioni degli ospiti (voto nel pallino oro 6.2) e cotture.
 * «Nuove» = arrivate dopo l'ultima visita alla pagina Recensioni (`ricettario:reviews-seen-at`,
 * scritta da `MarkReviewsSeen`); mai visitata = ultimi 7 giorni. Tempi relativi solo nel browser.
 */
const SEEN_KEY = "ricettario:reviews-seen-at";
const parseSeen = (raw: string): string | null => {
  const v: unknown = JSON.parse(raw);
  return typeof v === "string" ? v : null;
};
const WEEK = 7 * 24 * 3600_000;

const noop = () => () => {};
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

function ago(iso: string, now: number) {
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return "ieri";
  if (d < 7) return `${d} gg`;
  return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
}

/** Segna come lette le recensioni (montato nella pagina Recensioni) */
export function MarkReviewsSeen() {
  const [, setSeen] = useLocalStore<string | null>(SEEN_KEY, null, parseSeen);
  useEffect(() => {
    setSeen(new Date().toISOString());
    // una volta all'apertura della pagina
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function HubNews({ items, reviewDates }: { items: HubNewsItem[]; reviewDates: string[] }) {
  const mounted = useMounted();
  const [seen] = useLocalStore<string | null>(SEEN_KEY, null, parseSeen);
  // eslint-disable-next-line react-hooks/purity -- solo dopo il montaggio (mounted), mai nel disegno del server
  const now = mounted ? Date.now() : 0;
  const isNew = (iso: string) => mounted && (seen ? iso > seen : now - new Date(iso).getTime() < WEEK);
  const fresh = reviewDates.filter(isNew).length;

  return (
    <section aria-labelledby="hub-news" className="flex min-w-0 flex-col">
      <HubCaption
        id="hub-news"
        extra={
          fresh > 0 ? (
            <span className="rounded-full bg-oro-50 px-2 py-0.5 text-[0.75rem] font-bold tracking-normal text-giallo-ink normal-case">
              {fresh === 1 ? "1 recensione nuova" : `${fresh} recensioni nuove`}
            </span>
          ) : null
        }
        link={reviewDates.length ? { href: "/admin/recensioni", label: "Recensioni" } : undefined}
      >
        Novità
      </HubCaption>
      {items.length === 0 ? (
        <p className="rounded-card border border-blu-150 bg-white px-4 py-3.5 text-grigio">Nessuna recensione né cottura ancora.</p>
      ) : (
        <ul className="divide-y divide-blu-150 rounded-card border border-blu-150 bg-white">
          {items.map((n) => (
            <li key={`${n.kind}-${n.id}`} className="flex items-start gap-3 px-3.5 py-2.5">
              {n.kind === "review" ? (
                <span
                  className="tabular flex size-9 shrink-0 items-center justify-center rounded-full bg-oro-50 text-[0.9375rem] font-extrabold text-giallo-ink"
                  aria-label={`voto ${n.rating}`}
                >
                  {n.rating}
                </span>
              ) : (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.65rem] bg-area-ricette-50 text-area-ricette">
                  <PotIcon className="size-4" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {n.kind === "review" ? (
                  <>
                    {n.recipeId ? (
                      <Link href={`/ricette/${n.recipeId}`} className="font-semibold text-pretty hover:underline">
                        {n.recipe}
                      </Link>
                    ) : (
                      <p className="font-semibold text-pretty">{n.recipe}</p>
                    )}
                    <p className="text-(length:--fs-meta) text-grigio">
                      {n.who}
                      {n.menu && ` · ${n.menu}`}
                    </p>
                    {n.comment && <p className="mt-0.5 line-clamp-3 text-[0.875rem]">«{n.comment}»</p>}
                  </>
                ) : (
                  <>
                    <Link href={`/ricette/${n.recipeId}`} className="font-semibold text-pretty hover:underline">
                      Hai cucinato: {n.recipe}
                    </Link>
                    <p className="text-(length:--fs-meta) text-grigio">{n.total === 1 ? "la prima volta" : `${n.total} volte in tutto`}</p>
                  </>
                )}
              </div>
              <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[0.75rem] whitespace-nowrap text-grigio">
                {n.kind === "review" && isNew(n.at) && <span className="size-2 rounded-full bg-blu-600" aria-label="nuova" />}
                {mounted ? ago(n.at, now) : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
