"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { useLocalStore } from "@/lib/local-store";
import type { HubNewsItem } from "@/lib/admin-hub";
import { HubCaption } from "@/components/admin/HubCaption";

/**
 * «Ultimi voti» dell'hub `/admin` (30/11/2026, parere Impeccable: prima era «Novità» con voti e
 * cotture mescolati, e il link portava a una pagina con solo metà della lista). Solo recensioni
 * degli ospiti, voto nel pallino oro 6.2. **Ogni riga porta al suo ospite** dentro il suo menù in
 * Recensioni (`?menu=…&ospite=…`, gruppo e riga aperti ed evidenziati); il link in alto apre
 * Recensioni con le **nuove** in evidenza (`?nuove=1`).
 * «Nuove» = arrivate dopo l'ultimo «Segna come lette» in Recensioni (`useReviewsSeen`, chiave
 * `ricettario:reviews-seen-at` del dispositivo); mai segnate = ultimi 7 giorni. Non si azzera più
 * solo aprendo la pagina. Tempi relativi solo nel browser.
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

/** Quali recensioni sono nuove su questo dispositivo, e «Segna come lette» */
export function useReviewsSeen() {
  const mounted = useMounted();
  const [seen, setSeen] = useLocalStore<string | null>(SEEN_KEY, null, parseSeen);
  // eslint-disable-next-line react-hooks/purity -- solo dopo il montaggio, mai nel disegno del server
  const now = mounted ? Date.now() : 0;
  const isNew = (iso: string) => mounted && (seen ? iso > seen : now - new Date(iso).getTime() < WEEK);
  return { mounted, now, seen, isNew, markSeen: () => setSeen(new Date().toISOString()) };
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

/** Indirizzo di un ospite dentro il suo menù in Recensioni */
export const guestHref = (menuId: number | null, who: string) =>
  `/admin/recensioni?menu=${menuId ?? "senza"}&ospite=${encodeURIComponent(who)}`;

export function HubNews({ items, reviewDates }: { items: HubNewsItem[]; reviewDates: string[] }) {
  const { mounted, now, isNew } = useReviewsSeen();
  const fresh = reviewDates.filter(isNew).length;

  return (
    <section aria-labelledby="hub-news" className="flex min-w-0 flex-col">
      <HubCaption
        id="hub-news"
        extra={
          fresh > 0 ? (
            <span className="rounded-full bg-oro-50 px-2 py-0.5 text-[0.75rem] font-bold tracking-normal text-giallo-ink normal-case">
              {fresh === 1 ? "1 nuovo" : `${fresh} nuovi`}
            </span>
          ) : null
        }
        link={reviewDates.length ? { href: fresh ? "/admin/recensioni?nuove=1" : "/admin/recensioni", label: "Recensioni" } : undefined}
      >
        Ultimi voti
      </HubCaption>
      {items.length === 0 ? (
        <p className="rounded-card border border-blu-150 bg-white px-4 py-3.5 text-grigio">Ancora nessun voto degli ospiti.</p>
      ) : (
        <ul className="divide-y divide-blu-150 rounded-card border border-blu-150 bg-white">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={guestHref(n.menuId, n.who)}
                className="flex items-start gap-3 px-3.5 py-2.5 transition-colors first:rounded-t-card last:rounded-b-card hover:bg-blu-50"
              >
                <span
                  className="tabular flex size-9 shrink-0 items-center justify-center rounded-full bg-oro-50 text-[0.9375rem] font-extrabold text-giallo-ink"
                  aria-label={`voto ${n.rating}`}
                >
                  {n.rating}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-pretty">{n.recipe}</span>
                  <span className="block text-(length:--fs-meta) text-grigio">
                    {n.who}
                    {n.menu && ` · ${n.menu}`}
                  </span>
                  {n.comment && <span className="mt-0.5 line-clamp-3 block text-(length:--fs-ctl)">«{n.comment}»</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[0.75rem] whitespace-nowrap text-grigio">
                  {isNew(n.at) && <span className="size-2 rounded-full bg-blu-600" aria-label="nuovo" />}
                  {mounted ? ago(n.at, now) : ""}
                  <ChevronRight className="size-4 text-grigio-chiaro" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
