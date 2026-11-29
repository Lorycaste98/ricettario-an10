"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { clsx } from "clsx";
import { CalendarDays, ChevronRight, Link2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocalStore } from "@/lib/local-store";
import { resolveServeAt } from "@/lib/cook-schedule";
import { GroceryBagIcon, PotIcon } from "@/components/icons";
import { HiddenTag } from "@/components/ds/Tag";
import { ShareReviewLink } from "@/components/menu/ShareReviewLink";
import type { NextMenu } from "@/lib/queries";

/**
 * 13.9 · scheda «prossimo servizio», una sola per due posti (mockup `docs/design/schermate/7-hub-admin-v2.html`):
 * - in cima a `/menu` (`tone="menu"`, fondo `blu-800`): la vedono tutti; il visitatore ha conto alla
 *   rovescia e «Apri il menù», l'admin in più l'avanzamento e le azioni;
 * - in cima all'hub `/admin` (`tone="backstage"`, fondo indaco `adm-900` come la navigazione dietro
 *   le quinte: a colpo d'occhio è roba riservata), con in fondo il menù successivo (`after`).
 * Conto alla rovescia in giallo (il giallo è il tempo): «si inizia tra» fino all'inizio più presto
 * fra le ricette (pianificato nella timeline o calcolato all'indietro dal servizio), poi «al servizio
 * tra». Avanzamento in verde (fatto): spesa e ricette cucinate si leggono dal browser, dove le
 * salvano lista spesa e modalità cucina (`ricettario:shopping-list:{id}`, `ricettario:cook-mode:{id}`).
 * Le azioni seguono il momento: prima del servizio Modalità cucina e Lista spesa, dal giorno del
 * servizio anche «Link voti» (`share`, finestra 13.5 col QR).
 */
const TICK = 30_000;
const subscribeClock = (cb: () => void) => {
  const t = setInterval(cb, TICK);
  return () => clearInterval(t);
};

function useNow() {
  // Snapshot stabile fra due tick; null sul server (niente orari in HTML: fuso diverso)
  const tick = useSyncExternalStore(subscribeClock, () => Math.floor(Date.now() / TICK), () => null);
  return tick == null ? null : tick * TICK;
}

/** Numero grande + unità: giorni se manca almeno un giorno, altrimenti ore e minuti */
function span(ms: number): { value: string; unit: string } {
  const mins = Math.max(0, Math.round(ms / 60_000));
  const d = Math.floor(mins / 1440);
  if (d >= 1) return { value: String(d), unit: d === 1 ? "giorno" : "giorni" };
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return { value: `${h}h ${String(m).padStart(2, "0")}`, unit: "minuti" };
  return { value: String(m), unit: m === 1 ? "minuto" : "minuti" };
}

const clock = (t: number) =>
  new Date(t).toLocaleString("it-IT", { weekday: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " alle");

const parseKeys = (raw: string): string[] => {
  const v: unknown = JSON.parse(raw);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
};
const parseCook = (raw: string): Record<string, { cooked?: boolean }> => {
  const v: unknown = JSON.parse(raw);
  return typeof v === "object" && v !== null ? (v as Record<string, { cooked?: boolean }>) : {};
};
const EMPTY_KEYS: string[] = [];
const EMPTY_COOK: Record<string, { cooked?: boolean }> = {};

function Meter({ label, done, total }: { label: string; done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1">
      <span className="text-[0.8125rem] text-nav-muted">{label}</span>
      <b className="tabular text-[0.9375rem]">
        {done} di {total}
      </b>
      <span
        className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/15"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <span className="block h-full rounded-full bg-verde-200 transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

export interface AfterMenu {
  id: number;
  name: string;
  date: string;
}

export function NextMenuCard({
  menu,
  tone = "menu",
  share,
  after,
}: {
  menu: NextMenu;
  tone?: "menu" | "backstage";
  /** link e QR delle recensioni ospiti (solo admin) */
  share?: { url: string; qrDataUrl: string } | null;
  /** il menù dopo questo (solo nell'hub) */
  after?: AfterMenu | null;
}) {
  const { isAdmin } = useAuth();
  const now = useNow();
  const [checked] = useLocalStore(`ricettario:shopping-list:${menu.id}`, EMPTY_KEYS, parseKeys);
  const [cook] = useLocalStore(`ricettario:cook-mode:${menu.id}`, EMPTY_COOK, parseCook);

  const serve = resolveServeAt(menu.date, menu.servingTime);
  const serveAt = serve?.serveAt.getTime() ?? null;
  const starts = menu.recipeLeads
    .map((r) =>
      r.cookStartAt ? new Date(r.cookStartAt).getTime() : serveAt != null && r.leadMins > 0 ? serveAt - r.leadMins * 60_000 : null
    )
    .filter((t): t is number => t != null);
  const startAt = starts.length ? Math.min(...starts) : null;

  let countdown: { label: string; value: string; unit: string } | null = null;
  if (now != null && serveAt != null) {
    if (startAt != null && now < startAt) countdown = { ...span(startAt - now), label: `si inizia ${clock(startAt)}` };
    else if (serve?.hasTime && now < serveAt) countdown = { ...span(serveAt - now), label: "al servizio" };
    else if (!serve?.hasTime && now < serveAt) countdown = { ...span(serveAt - now), label: "al giorno del menù" };
  }

  // Dal giorno del servizio (nel fuso del browser) compare «Link voti»
  const serviceDay =
    now != null && new Date(menu.date).toLocaleDateString("sv-SE", { timeZone: "UTC" }) <= new Date(now).toLocaleDateString("sv-SE");

  const day = new Date(menu.date).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const keys = new Set(menu.shoppingKeys ?? []);
  const bought = checked.filter((k) => keys.has(k)).length;
  const cooked = menu.recipeIds.filter((id) => cook[id]?.cooked).length;

  const backstage = tone === "backstage";
  const ghost =
    "inline-flex h-(--h-btn) min-w-0 items-center justify-center gap-[0.45em] rounded-ctl border border-white/35 px-[0.85em] font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/10 [&_svg]:size-[1.15em] [&_svg]:shrink-0";
  const meta = [day, menu.servingTime && `ore ${menu.servingTime}`, menu.people != null && `${menu.people} persone`, `${menu.recipes} ${menu.recipes === 1 ? "piatto" : "piatti"}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      aria-labelledby="next-menu-t"
      className={clsx("@container rounded-card text-white", backstage ? "bg-adm-900" : "bg-blu-800")}
    >
      <div
        className={clsx(
          "grid gap-[1em] px-[1.1em] pt-[1em] pb-[1.1em] @min-[620px]:gap-x-8 @min-[620px]:px-[1.5em] @min-[620px]:pt-[1.25em]",
          isAdmin
            ? "@min-[620px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @min-[1000px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_14rem]"
            : "@min-[620px]:grid-cols-[minmax(0,1fr)_auto]"
        )}
      >
        <div className="min-w-0">
          <p className="text-[0.75rem] font-bold tracking-[0.12em] text-nav-muted uppercase">Prossimo servizio</p>
          <h2 id="next-menu-t" className="mt-0.5 flex flex-wrap items-center gap-2 text-(length:--fs-page) leading-tight font-bold">
            <Link href={`/menu/${menu.id}`} className="hover:underline">
              {menu.name}
            </Link>
            {!menu.published && <HiddenTag label="Non pronto" />}
          </h2>
          <p className="mt-1 text-[0.875rem] text-nav-muted first-letter:uppercase">{meta}</p>
          {countdown && (
            <p className="mt-3 flex items-baseline gap-2">
              <b className="tabular text-[clamp(2.25rem,7cqi,3rem)] leading-[0.9] font-extrabold text-giallo-400">{countdown.value}</b>
              <span className="text-[0.875rem] leading-tight text-nav-muted">
                {countdown.unit}
                <span className="block font-semibold text-white">{countdown.label}</span>
              </span>
            </p>
          )}
        </div>

        {isAdmin && (
          <div className="grid content-center gap-3">
            {menu.shoppingKeys && keys.size > 0 && <Meter label="Spesa fatta" done={bought} total={keys.size} />}
            {menu.recipeIds.length > 0 && <Meter label="Ricette cucinate" done={cooked} total={menu.recipeIds.length} />}
            {serviceDay && menu.reviews > 0 && (
              <p className="text-[0.875rem] text-nav-muted">
                Voti arrivati: <b className="tabular text-white">{menu.reviews}</b>
              </p>
            )}
          </div>
        )}

        <div
          className={clsx(
            "grid content-center gap-2",
            isAdmin ? "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @min-[620px]:col-start-2 @min-[1000px]:col-start-3 @min-[1000px]:row-start-1 @min-[1000px]:grid-cols-1" : "@min-[620px]:self-end"
          )}
        >
          {isAdmin ? (
            <>
              <Link
                href={`/menu/${menu.id}/cucina`}
                className="inline-flex h-(--h-btn) min-w-0 items-center justify-center gap-[0.45em] rounded-ctl bg-white px-[0.85em] font-semibold whitespace-nowrap text-blu-950 transition-colors hover:bg-blu-100 [&_svg]:size-[1.15em] [&_svg]:shrink-0"
              >
                <PotIcon aria-hidden /> Modalità cucina
              </Link>
              <Link href={`/menu/${menu.id}#spesa`} className={ghost}>
                <GroceryBagIcon aria-hidden /> Lista spesa
              </Link>
              {serviceDay && share && (
                <ShareReviewLink
                  url={share.url}
                  qrDataUrl={share.qrDataUrl}
                  menuName={menu.name}
                  trigger={(open) => (
                    <button type="button" onClick={open} className={clsx(ghost, "col-span-full @min-[1000px]:col-span-1")}>
                      <Link2 aria-hidden /> Link voti
                    </button>
                  )}
                />
              )}
            </>
          ) : (
            <Link href={`/menu/${menu.id}`} className={ghost}>
              Apri il menù <ChevronRight aria-hidden />
            </Link>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="flex min-h-[2.75rem] items-center gap-2 border-t border-white/15 px-[1.1em] text-[0.875rem] text-nav-muted @min-[620px]:px-[1.5em]">
          {after ? (
            <span className="flex min-w-0 items-center gap-2">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              <span className="truncate">
                Poi:{" "}
                <Link href={`/menu/${after.id}`} className="font-semibold text-white hover:underline">
                  {after.name}
                </Link>{" "}
                · {new Date(after.date).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" })}
              </span>
            </span>
          ) : null}
          <Link href={`/menu/${menu.id}`} className="ml-auto inline-flex min-h-[2.75rem] shrink-0 items-center gap-1 font-semibold text-white hover:underline">
            Apri il menù <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}
