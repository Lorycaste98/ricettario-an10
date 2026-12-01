"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { BookOpen, CalendarDays, CalendarRange, ChevronRight, Hourglass, SlidersHorizontal, Star, Tags, TrendingUp } from "lucide-react";
import { clsx } from "clsx";
import { Field, TextInput } from "@/components/ds/Field";
import { Segmented, Switch } from "@/components/ds/Controls";
import { Button, IconButton } from "@/components/ds/Button";
import { PageHeader } from "@/components/ds/PageHeader";
import { Modal } from "@/components/ui/Modal";
import { ReorderList, ReorderRow } from "@/components/ui/ReorderList";
import { FormError } from "@/components/admin/FormParts";
import { GroceryBagIcon, PotIcon } from "@/components/icons";
import { useLocalStore } from "@/lib/local-store";
import { useScrollEdges } from "@/lib/use-scroll-edges";
import type { StatItem, StatsData } from "@/lib/admin-stats";
import { MonthBars, RatingDistribution, WeekdayBars } from "@/components/admin/StatsCharts";

/**
 * 13.3 · Statistiche (`/admin/statistiche`), versione del 30/11/2026 dopo la critica di Impeccable:
 * - **iPad e PC: una schermata sola**, senza scroll. Le caselle scelte stanno in una griglia
 *   (2 colonne, 3 da 1000px di contenitore) con tante righe quante ne entrano nell'altezza dello
 *   schermo (casella almeno `MIN_TILE` alta); quelle in più vanno su una **seconda pagina da
 *   sfogliare** di lato, con i pallini;
 * - **telefono: una casella alla volta**, a tutto schermo, da sfogliare col dito; sopra la fila dei
 *   nomi sempre in vista (mai una tendina) e l'ultima vista resta ricordata;
 * - **«Personalizza»** in testata: quali caselle e in che ordine, **per dispositivo** (localStorage
 *   `ricettario:stats-tiles`, come le card per riga: dipende dallo schermo, non dall'account);
 * - periodo e tre numeri in due righe sottili in cima. Le classifiche mostrano le righe che stanno
 *   nella casella, «Tutte» le apre in una finestra. Niente più × che escludeva un ingrediente:
 *   si fa in Gestione → Ingredienti (è una scelta del catalogo).
 * Dati da `lib/admin-stats.ts` (pagina e API), grafici in `StatsCharts.tsx` (Observable Plot).
 */

type PresetKey = "all" | "month" | "3months" | "year" | "custom";
type Period = { preset: PresetKey; from: string; to: string };
const PRESETS: { key: Exclude<PresetKey, "custom">; label: string }[] = [
  { key: "month", label: "Mese" },
  { key: "3months", label: "3 mesi" },
  { key: "year", label: "Anno" },
  { key: "all", label: "Tutto" },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function presetRange(p: Exclude<PresetKey, "custom">) {
  const now = new Date();
  if (p === "all") return { from: "", to: "" };
  if (p === "year") return { from: `${now.getFullYear()}-01-01`, to: ymd(now) };
  const d = new Date(now);
  d.setMonth(d.getMonth() - (p === "month" ? 1 : 3));
  return { from: ymd(d), to: ymd(now) };
}
const short = (s: string) => {
  const [y, m, d] = s.split("-");
  return `${Number(d)}/${Number(m)}/${y.slice(2)}`;
};
function periodText(p: Period) {
  if (p.preset === "custom") {
    if (p.from && p.to) return `dal ${short(p.from)} al ${short(p.to)}`;
    return p.from ? `dal ${short(p.from)}` : `fino al ${short(p.to)}`;
  }
  return { all: "da sempre", month: "nell'ultimo mese", "3months": "negli ultimi 3 mesi", year: "da inizio anno" }[p.preset];
}
const fmt = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

// ── caselle ────────────────────────────────────────────────────────────────

type TileId =
  | "cooks-month"
  | "top-rated"
  | "rating-dist"
  | "top-cooked"
  | "menu-scores"
  | "never-cooked"
  | "weekday"
  | "reviews-month"
  | "top-ingredients"
  | "categories"
  | "tags";

interface TileDef {
  id: TileId;
  title: string;
  /** nome corto per la fila del telefono */
  short: string;
  icon: ComponentType<{ className?: string }>;
  hint: (all: boolean, d: StatsData) => string;
}

const TILES: TileDef[] = [
  { id: "cooks-month", title: "Cotture per mese", short: "Cotture", icon: PotIcon, hint: (all) => (all ? "registrate con «Ho cucinato»" : "nel periodo") },
  { id: "top-rated", title: "Più apprezzate dagli ospiti", short: "Più apprezzate", icon: Star, hint: () => "media dei voti, almeno 2 voti" },
  { id: "rating-dist", title: "Come votano gli ospiti", short: "Voti 1–10", icon: Star, hint: () => "quante volte è stato dato ogni voto" },
  { id: "top-cooked", title: "Più cucinate", short: "Più cucinate", icon: PotIcon, hint: (all) => (all ? "volte in tutto" : "volte nel periodo") },
  { id: "menu-scores", title: "Voto medio per menù", short: "Menù", icon: CalendarRange, hint: () => "media dei voti degli ospiti, la cena migliore in cima" },
  { id: "never-cooked", title: "Mai cucinate", short: "Mai cucinate", icon: Hourglass, hint: (_, d) => `${d.neverCooked.total} ricette pronte, le più vecchie prima` },
  { id: "weekday", title: "Quando si cucina", short: "Giorni", icon: CalendarDays, hint: () => "cotture per giorno della settimana" },
  { id: "reviews-month", title: "Voti degli ospiti per mese", short: "Voti per mese", icon: TrendingUp, hint: () => "la media è nel fumetto" },
  { id: "top-ingredients", title: "Ingredienti più usati", short: "Ingredienti", icon: GroceryBagIcon, hint: () => "in quante ricette" },
  { id: "categories", title: "Categorie", short: "Categorie", icon: BookOpen, hint: () => "ricette per categoria" },
  { id: "tags", title: "Tag", short: "Tag", icon: Tags, hint: () => "ricette per tag" },
];
const TILE = new Map(TILES.map((t) => [t.id, t]));

interface TilePrefs {
  order: TileId[];
  off: TileId[];
}
const DEFAULT_PREFS: TilePrefs = { order: TILES.map((t) => t.id), off: [] };
const parsePrefs = (raw: string): TilePrefs => {
  const v: unknown = JSON.parse(raw);
  if (typeof v !== "object" || v === null) return DEFAULT_PREFS;
  const p = v as Partial<TilePrefs>;
  const known = (a: unknown): TileId[] => (Array.isArray(a) ? a.filter((x): x is TileId => TILE.has(x as TileId)) : []);
  const order = known(p.order);
  // caselle nuove (aggiunte dopo che la scelta è stata salvata) in fondo, accese
  for (const t of TILES) if (!order.includes(t.id)) order.push(t.id);
  return { order, off: known(p.off) };
};
const parseId = (raw: string): string | null => {
  const v: unknown = JSON.parse(raw);
  return typeof v === "string" ? v : null;
};

const MIN_TILE = 240; // px: sotto, i grafici non si leggono più
const GAP = 12;
const ROW_H = 40; // riga di classifica
const HEAD_H = 62; // testata della casella

function Ranking({ items, bar, max, unit, limit, plain }: { items: StatItem[]; bar: string; max?: number; unit?: (v: number) => string; limit?: number; plain?: boolean }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <ol className="flex flex-col">
      {shown.map((it, i) => (
        <li key={it.name + i} className="flex h-10 items-center gap-2">
          <span className="tabular w-5 shrink-0 text-right text-[0.8125rem] text-grigio">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              {it.color && <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full" style={{ background: it.color }} />}
              {it.href ? (
                <Link href={it.href} className="min-w-0 flex-1 truncate font-semibold hover:underline">
                  {it.name}
                </Link>
              ) : (
                <span className="min-w-0 flex-1 truncate font-semibold">{it.name}</span>
              )}
              {it.note && <span className="shrink-0 text-[0.75rem] text-grigio">{it.note}</span>}
              {!plain && <b className="tabular shrink-0">{unit ? unit(it.value) : fmt(it.value)}</b>}
            </div>
            {!plain && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blu-100" aria-hidden>
                <div className={clsx("h-full rounded-full", bar)} style={{ width: `${Math.max(2, (it.value / top) * 100)}%` }} />
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

type RankSpec = { items: StatItem[]; bar: string; max?: number; unit?: (v: number) => string; plain?: boolean; empty: string; footer?: ReactNode };

function rankSpec(id: TileId, d: StatsData, all: boolean): RankSpec | null {
  switch (id) {
    case "top-cooked":
      return { items: d.topCooked, bar: "bg-area-ricette", unit: (v) => `${v}×`, empty: all ? "Nessuna cottura registrata." : "Nessuna cottura in questo periodo." };
    case "top-rated":
      return { items: d.topRated, bar: "bg-oro-500", max: 10, empty: "Servono almeno 2 voti su una ricetta." };
    case "never-cooked":
      return { items: d.neverCooked.items, bar: "", plain: true, empty: "Le hai cucinate tutte almeno una volta." };
    case "top-ingredients":
      return {
        items: d.topIngredients,
        bar: "bg-area-ingredienti",
        empty: "Nessun ingrediente.",
        footer: (
          <Link href="/admin/ingredienti" className="font-semibold text-blu-700 hover:underline">
            Per togliere un ingrediente dai conteggi: Gestione → Ingredienti ›
          </Link>
        ),
      };
    case "menu-scores":
      // era un grafico a punti sulla data: con cene vicine i nomi si coprivano (01/12/2026). Una
      // classifica si legge sempre, e «Tutte» apre l'elenco intero come per le ricette
      return {
        items: [...d.menuScores]
          .sort((a, b) => b.avg - a.avg || b.count - a.count)
          .map((m) => ({
            name: m.name,
            value: m.avg,
            href: `/menu/${m.id}`,
            note: `${new Date(m.date).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "")} · ${m.count} voti`,
          })),
        bar: "bg-oro-500",
        max: 10,
        empty: "Nessun menù votato in questo periodo.",
      };
    case "categories":
      return { items: d.topCategories, bar: "bg-area-vocabolario", empty: "Nessuna categoria usata." };
    case "tags":
      return { items: d.topTags, bar: "bg-area-vocabolario", empty: "Nessun tag usato." };
    default:
      return null;
  }
}

function chartFor(id: TileId, d: StatsData): ReactNode | string {
  switch (id) {
    case "cooks-month":
      return d.months.some((m) => m.cooks) ? (
        <MonthBars months={d.months} field="cooks" color="area-ricette" unit={(p) => `${p.cooks} ${p.cooks === 1 ? "cottura" : "cotture"}`} />
      ) : (
        "Nessuna cottura registrata in questo periodo."
      );
    case "reviews-month":
      return d.months.some((m) => m.reviews) ? (
        <MonthBars
          months={d.months}
          field="reviews"
          color="oro-500"
          unit={(p) => (p.reviews ? `${p.reviews} voti · media ${String(p.avg).replace(".", ",")}` : "nessun voto")}
        />
      ) : (
        "Nessun voto in questo periodo."
      );
    case "rating-dist":
      return d.ratingDist.some((n) => n > 0) ? <RatingDistribution dist={d.ratingDist} /> : "Nessun voto in questo periodo.";
    case "weekday":
      return d.weekdays.some((n) => n > 0) ? <WeekdayBars weekdays={d.weekdays} /> : "Nessuna cottura in questo periodo.";
    default:
      return null;
  }
}

/** Una casella: testata, poi grafico o classifica che riempie lo spazio. `height` = alta fissa */
function Tile({ def, data, all, height, onOpen }: { def: TileDef; data: StatsData; all: boolean; height: number; onOpen: (id: TileId) => void }) {
  const Icon = def.icon;
  const rank = rankSpec(def.id, data, all);
  const limit = rank ? Math.max(1, Math.floor((height - HEAD_H - 12) / ROW_H)) : 0;
  const more = rank && rank.items.length > limit;
  const chart = rank ? null : chartFor(def.id, data);
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-card border border-blu-150 bg-white" style={{ height }}>
      <header className="flex shrink-0 items-start gap-2.5 px-4 pt-3 pb-1.5" style={{ minHeight: HEAD_H }}>
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[0.6rem] bg-adm-100 text-adm-900">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate leading-tight font-bold">{def.title}</h2>
          <p className="truncate text-(length:--fs-meta) text-grigio">{def.hint(all, data)}</p>
        </div>
        {more && (
          <button
            type="button"
            onClick={() => onOpen(def.id)}
            className="hit-44 -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-[0.5rem] px-1.5 py-1 text-(length:--fs-ctl) font-semibold text-blu-700 hover:bg-blu-50"
          >
            Tutte <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 px-3 pb-2">
        {rank ? (
          rank.items.length ? (
            <div className="px-1">
              <Ranking {...rank} limit={limit} />
            </div>
          ) : (
            <p className="px-1 pt-2 text-grigio">{rank.empty}</p>
          )
        ) : typeof chart === "string" ? (
          <p className="px-1 pt-2 text-grigio">{chart}</p>
        ) : (
          chart
        )}
      </div>
    </section>
  );
}

// ── pagina ─────────────────────────────────────────────────────────────────

export function StatsBoard({ initial }: { initial: StatsData }) {
  const [data, setData] = useState(initial);
  const [period, setPeriod] = useState<Period>({ preset: "all", from: "", to: "" });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<Period | null>(null);
  const [picker, setPicker] = useState<{ from: string; to: string } | null>(null);
  const [prefs, setPrefs] = useLocalStore<TilePrefs>("ricettario:stats-tiles", DEFAULT_PREFS, parsePrefs);
  const [lastPhone, setLastPhone] = useLocalStore<string | null>("ricettario:stats-phone-tile", null, parseId);
  const [editing, setEditing] = useState(false);
  const [full, setFull] = useState<TileId | null>(null);

  // misura: larghezza della pagina e spazio fino al fondo dello schermo
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<{ w: number; avail: number } | null>(null);
  const measure = useCallback(() => {
    const root = rootRef.current;
    const grid = gridRef.current;
    if (!root || !grid) return;
    const top = grid.getBoundingClientRect().top + window.scrollY;
    const tabs = window.innerWidth < 700 ? 80 : 0; // barra in basso sotto i 700px di schermo (fondo di main: 2rem sopra, già contato)
    setBox({ w: root.clientWidth, avail: Math.max(MIN_TILE, window.innerHeight - top - tabs - 36) });
  }, []);
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const load = async (next: Period) => {
    setLoading(true);
    setLoadError(null);
    try {
      const q = new URLSearchParams();
      if (next.from) q.set("from", next.from);
      if (next.to) q.set("to", next.to);
      const res = await fetch(`/api/admin/stats?${q}`);
      if (!res.ok) throw new Error();
      setData(await res.json());
      setPeriod(next); // le scritte del periodo cambiano solo quando arrivano i dati
    } catch {
      setLoadError(next);
    } finally {
      setLoading(false);
    }
  };

  const all = period.preset === "all";
  const t = data.totals;
  const shown = prefs.order.filter((id) => !prefs.off.includes(id));
  const phone = box ? box.w < 620 : false;
  const cols = !box || phone ? 1 : box.w >= 1000 ? 3 : 2;
  const dotsH = 28;
  const rows = box && !phone ? Math.max(1, Math.floor((box.avail - dotsH + GAP) / (MIN_TILE + GAP))) : 1;
  const perPage = phone ? 1 : rows * cols;
  const pages: TileId[][] = [];
  for (let i = 0; i < shown.length; i += perPage) pages.push(shown.slice(i, i + perPage));
  const multi = pages.length > 1;
  const tileH = box ? Math.floor((box.avail - (multi ? dotsH : 0) - GAP * (rows - 1)) / rows) : 300;

  // pagina corrente della traccia (pallini / fila del telefono)
  const [page, setPage] = useState(0);
  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== page) {
      setPage(i);
      if (phone && pages[i]) setLastPhone(pages[i][0]);
    }
  };
  // la fila dei nomi segue la casella mostrata; sfumature ai lati di fila e caselle finché c'è altro
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const [setChipsEl, chipsFade] = useScrollEdges(shown.length);
  const [setTrackEl, trackFade] = useScrollEdges(pages.length, "1.25rem");
  useEffect(() => {
    const chip = chipsRef.current?.children[page] as HTMLElement | undefined;
    chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [page]);
  const goTo = (i: number, smooth = true) => trackRef.current?.scrollTo({ left: i * trackRef.current.clientWidth, behavior: smooth ? "smooth" : "auto" });

  // sul telefono si riparte dall'ultima casella vista
  const restored = useRef(false);
  useEffect(() => {
    if (!phone || restored.current || !box) return;
    restored.current = true;
    const i = lastPhone ? shown.indexOf(lastPhone as TileId) : -1;
    if (i > 0) requestAnimationFrame(() => goTo(i, false));
  });

  const fullDef = full ? TILE.get(full) : null;
  const fullRank = full ? rankSpec(full, data, all) : null;

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      <PageHeader
        title="Statistiche"
        meta={loading ? "Aggiorno…" : `Numeri ${periodText(period)}`}
        actions={
          <Button variant="secondary" size="sm" icon={<SlidersHorizontal />} onClick={() => setEditing(true)}>
            Personalizza
          </Button>
        }
      />

      {/* periodo e numeri: due righe sottili, una sola da 1000px */}
      <div className="flex flex-col gap-2 @min-[1000px]:flex-row @min-[1000px]:items-center">
        <div className="flex items-center gap-2 @min-[1000px]:w-[26rem] @min-[1000px]:shrink-0">
          <Segmented
            label="Periodo"
            value={period.preset}
            onChange={(k) => k !== "custom" && void load({ preset: k, ...presetRange(k) })}
            options={PRESETS.map((o) => ({ value: o.key as PresetKey, label: o.label }))}
            className="min-w-0 flex-1"
          />
          <IconButton label="Scegli le date" size="md" shape="square" active={period.preset === "custom"} onClick={() => setPicker({ from: period.from, to: period.to })}>
            <CalendarDays />
          </IconButton>
        </div>
        <dl className="grid min-w-0 flex-1 grid-cols-3 divide-x divide-blu-150 rounded-card border border-blu-150 bg-white">
          {[
            { k: "Cotture", v: fmt(t.cooks) },
            { k: "Voti ospiti", v: fmt(t.reviews), s: t.avg != null ? `media ${fmt(t.avg)}` : undefined },
            { k: all ? "Ricette" : "Ricette nuove", v: fmt(t.recipes) },
          ].map((x) => (
            <div key={x.k} className="flex min-w-0 flex-col px-3 py-1.5 @min-[620px]:flex-row @min-[620px]:items-baseline @min-[620px]:gap-2">
              <dt className="truncate text-[0.8125rem] text-grigio @min-[620px]:order-2">
                {x.k}
                {x.s && <span className="hidden @min-[620px]:inline"> · {x.s}</span>}
              </dt>
              <dd className="tabular text-[1.25rem] leading-tight font-extrabold">{x.v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {loadError && (
        <FormError action={<Button size="sm" variant="secondary" onClick={() => void load(loadError)}>Riprova</Button>}>
          Non riesco ad aggiornare le statistiche: quelle sotto sono ancora {periodText(period)}.
        </FormError>
      )}

      {/* telefono: fila dei nomi sempre in vista */}
      {phone && shown.length > 1 && (
        <div
          ref={(el) => {
            chipsRef.current = el;
            setChipsEl(el);
          }}
          style={chipsFade}
          className="-mx-(--main-px) flex gap-1.5 overflow-x-auto px-(--main-px) pb-0.5 [scrollbar-width:none]" role="tablist" aria-label="Statistiche">
          {shown.map((id, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={i === page}
              onClick={() => goTo(i)}
              className={clsx(
                "hit-44 h-(--h-sm) shrink-0 rounded-full border px-3 text-(length:--fs-ctl) font-semibold whitespace-nowrap transition-colors",
                i === page ? "border-blu-800 bg-blu-800 text-white" : "border-blu-200 bg-white text-blu-950"
              )}
            >
              {TILE.get(id)!.short}
            </button>
          ))}
        </div>
      )}

      <div ref={gridRef} className="flex flex-col gap-2">
        {shown.length === 0 ? (
          <div className="rounded-card border border-dashed border-blu-250 bg-white px-4 py-6 text-center">
            <p className="font-semibold">Nessuna statistica scelta</p>
            <Button variant="secondary" size="sm" className="mt-2" icon={<SlidersHorizontal />} onClick={() => setEditing(true)}>
              Personalizza
            </Button>
          </div>
        ) : (
          <div
            ref={(el) => {
              trackRef.current = el;
              setTrackEl(el);
            }}
            style={{ gap: GAP, ...trackFade }}
            onScroll={onScroll}
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
          >
            {pages.map((ids, pi) => (
              <div
                key={pi}
                className="grid w-full shrink-0 snap-start"
                style={{ gap: GAP, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: tileH }}
                aria-label={multi ? `Pagina ${pi + 1} di ${pages.length}` : undefined}
              >
                {ids.map((id) => (
                  <Tile key={id} def={TILE.get(id)!} data={data} all={all} height={tileH} onOpen={setFull} />
                ))}
              </div>
            ))}
          </div>
        )}
        {/* pallini: quante pagine (sul telefono quante caselle) e dove sei */}
        {multi && (
          <div className="flex h-5 items-center justify-center gap-2">
            {pages.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={phone ? TILE.get(shown[i])!.title : `Pagina ${i + 1}`}
                aria-current={i === page || undefined}
                onClick={() => goTo(i)}
                className={clsx("hit-44 size-2.5 rounded-full transition-colors", i === page ? "bg-blu-800" : "bg-blu-200 hover:bg-blu-250")}
              />
            ))}
          </div>
        )}
      </div>

      {/* classifica intera */}
      <Modal open={!!fullDef} onClose={() => setFull(null)} title={fullDef?.title ?? ""} variant="drawer">
        {fullDef && fullRank && (
          <>
            <p className="mb-2 text-(length:--fs-meta) text-grigio">{fullDef.hint(all, data)}</p>
            <Ranking {...fullRank} />
            {fullRank.footer && <p className="mt-3 text-(length:--fs-ctl)">{fullRank.footer}</p>}
          </>
        )}
      </Modal>

      {/* Personalizza: quali caselle e in che ordine, per questo dispositivo */}
      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Personalizza"
        variant="drawer"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button variant="ghost" onClick={() => setPrefs(DEFAULT_PREFS)}>
              Ripristina
            </Button>
            <Button onClick={() => setEditing(false)}>Fatto</Button>
          </div>
        }
      >
        <p className="mb-3 text-(length:--fs-ctl) text-grigio">
          Vale solo su questo dispositivo.{" "}
          {phone ? "Sul telefono si vedono una alla volta, da sfogliare." : `Su questo schermo ne stanno ${perPage} per pagina; le altre vanno nella pagina accanto.`}
        </p>
        <ReorderList values={prefs.order} onReorder={(order) => setPrefs({ ...prefs, order })} as="ul" className="flex flex-col divide-y divide-blu-150 rounded-card border border-blu-150 bg-white">
          {prefs.order.map((id) => {
            const def = TILE.get(id)!;
            const on = !prefs.off.includes(id);
            const pos = shown.indexOf(id);
            return (
              <ReorderRow key={id} value={id} as="li" className="flex min-h-12 items-center gap-2 bg-white px-2 first:rounded-t-card last:rounded-b-card" handleSize="h-9 w-7">
                {(handle) => (
                  <>
                    {handle}
                    <def.icon className={clsx("size-4 shrink-0", on ? "text-adm-900" : "text-grigio")} />
                    <span className={clsx("min-w-0 flex-1 truncate", on ? "font-semibold" : "text-grigio")}>{def.title}</span>
                    {on && !phone && <span className="tabular shrink-0 text-[0.75rem] text-grigio">p. {Math.floor(pos / perPage) + 1}</span>}
                    <Switch
                      checked={on}
                      hideLabel
                      label={`Mostra ${def.title}`}
                      onChange={(v) => setPrefs({ ...prefs, off: v ? prefs.off.filter((x) => x !== id) : [...prefs.off, id] })}
                    />
                  </>
                )}
              </ReorderRow>
            );
          })}
        </ReorderList>
      </Modal>

      <Modal open={picker !== null} onClose={() => setPicker(null)} title="Scegli le date" size="sm">
        {picker && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Dal">
                {(p) => <TextInput {...p} type="date" value={picker.from} max={picker.to || undefined} onChange={(e) => setPicker({ ...picker, from: e.target.value })} />}
              </Field>
              <Field label="Al">
                {(p) => <TextInput {...p} type="date" value={picker.to} min={picker.from || undefined} onChange={(e) => setPicker({ ...picker, to: e.target.value })} />}
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPicker(null)}>
                Annulla
              </Button>
              <Button
                disabled={!picker.from && !picker.to}
                onClick={() => {
                  void load({ preset: "custom", ...picker });
                  setPicker(null);
                }}
              >
                Applica
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
