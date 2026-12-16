"use client";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { clsx } from "clsx";
import { AlarmClock, Check, ChevronLeft, ChevronRight, Move, Pin, TriangleAlert } from "lucide-react";
import {
  formatClock,
  formatSpan,
  snapMinutes,
  type RecipeSchedule,
  type TimelineRecipe,
  formatDayLong,
  formatDayShort,
} from "@/lib/cook-timeline";
import { STEP_KIND_LABEL, formatMinutes, type StepKind } from "@/lib/types";
import { Segmented } from "@/components/ds/Controls";
import { useLocalStore } from "@/lib/local-store";
import { Button } from "@/components/ds/Button";
import { QuickRecipeTag } from "@/components/ds/Tag";
import { RecipePlanPanel } from "@/components/menu/RecipePlanPanel";
import type { CookState } from "@/components/menu/MenuCookMode";
import type { StepChange } from "@/components/menu/CookPlanner";

/** Avanzamento di una ricetta mostrato sulla sua barra: passi fatti e stato */
export interface LaneProgress {
  done: number;
  state: CookState;
}

/*
 * 13.6 · Programma della modalità cucina (rifatto il 15/12/2026, mockup
 * `docs/design/schermate/9-cucina-programma-v2.html`). Una corsia per ricetta con il **nome sopra
 * la barra** (niente colonna dei nomi: su iPad mini la timeline restava schiacciata), barra a
 * segmenti per passo — preparazione e cottura piene, attese sottili, pause puntinate, puntina sui
 * passi con l'ora fissa —, linee «adesso» e «servizio».
 * - **Ore vuote piegate**: le ore senza niente da fare (solo attese, o niente) più lunghe di 3 h
 *   diventano una striscia stretta «≈ 8h», così la notte prima non schiaccia le ricette brevi.
 *   Con «Sposta orari» l'asse torna lineare (il trascinamento deve essere proporzionale).
 * - **Periodo** = **scala**, non filtro: quanto tempo sta in una schermata, contato all'indietro dal
 *   servizio, quattro scelte ben distanziate (`PERIODS`): «4 ore» · «Da ieri» · «Settimana» · «Tutto».
 *   Le ricette ci sono sempre tutte: la timeline si apre sul periodo (scorsa fino al servizio) e
 *   **scorre in orizzontale** indietro fino alla prima ricetta (dita / trackpad, col mouse trascinando
 *   lo sfondo). «Tutto» ci sta sempre senza scorrere. Le ore vuote restano piegate anche scorrendo.
 *   Di partenza (`autoPeriod`) il più stretto che contiene le ricette che arrivano al giorno del
 *   servizio. Una ricetta con la barra fuori vista tiene il **nome attaccato al bordo** con un chip
 *   «‹ ven 18/12 · 21:30 → 21:36» che fa scorrere fino a lei (`revealX`); ombre ai lati finché
 *   c'è altro da scorrere; cambiando larghezza (pannello aperto, «Sposta orari») resta in vista lo
 *   stesso istante.
 * - **Mani occupate**: quante preparazioni si sovrappongono, col momento più pieno.
 * - **Avanzamento sulle barre** (strada C, 15/12/2026): passi fatti sbiaditi, passo corrente con
 *   l'anello arancio, «3/4» o «✓ fatta» accanto al nome. Le card stanno nella vista Cucina.
 * - Toccando una ricetta si apre il suo pannello (`RecipePlanPanel`): passi, ore fisse, editor.
 *   Contenitore largo → a destra (entra scorrendo, la timeline si ridisegna stretta); medio → sotto.
 * - **Telefono** (contenitore < 600px): solo da leggere, scelta **«Lista | Timeline»** (del dispositivo,
 *   `ricettario:cook-phone-view`, di partenza Lista). Timeline = la stessa `Board` compatta (corsie
 *   più basse, periodo a tutta larghezza, niente legenda, «Sposta orari» né pannello: il tocco porta
 *   alla card in Cucina). Lista = **agenda**
 *   (`PhoneAgenda`): «Adesso / Prossimi passi» e le ricette in ordine di inizio raggruppate per giorno; il tocco
 *   porta alla card in Cucina, dove restano le modifiche al volo (orari della ricetta, ora fissa e
 *   durata del passo). La pianificazione vera (timeline, trascinamento, pannello) è da iPad o PC.
 * - **Trascinare** solo con «Sposta orari» acceso: fuori da lì le barre non si muovono e la pagina
 *   scorre normalmente (prima un tocco di 1px spostava la ricetta di 4 minuti). Trascinamento a
 *   mano con i pointer event: niente `dragConstraints` di motion, che ricalcolava la posizione
 *   delle barre a ogni ridimensionamento e le faceva scivolare via dal loro orario.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const FOLD_MIN_GAP = 3 * HOUR;
const LANE_H = 46;
/** Corsia della timeline compatta del telefono: nome sopra, barra più bassa */
const LANE_H_COMPACT = 38;
const PANEL_W = 360;
const PANEL_GAP = 16;
/** Sotto questa larghezza di contenitore: telefono (lista o timeline compatta da leggere) */
const PHONE_BELOW = 600;

/** Telefono: «Lista» (agenda) o «Timeline» compatta, scelta del dispositivo */
type PhoneView = "lista" | "timeline";
const PHONE_VIEW_KEY = "ricettario:cook-phone-view";
const parsePhoneView = (raw: string): PhoneView => (JSON.parse(raw) === "timeline" ? "timeline" : "lista");
/** Da questa larghezza il pannello sta a destra, sotto sta sotto la timeline */
const SIDE_FROM = 900;

// ─── Periodo mostrato ────────────────────────────────────────────────────────

const DAY_MS = 24 * HOUR;
type PeriodId = "all" | "4h" | "ieri" | "settimana";
interface Period {
  id: PeriodId;
  label: string;
  /** inizio del periodo, dato l'istante del servizio */
  from: (serveT: number) => number;
}
const midnight = (t: number, daysBack = 0) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysBack);
  return d.getTime();
};
/** Dal più stretto al più largo (senza «Tutto», che dipende dalle ricette) */
const PERIODS: Period[] = [
  { id: "4h", label: "4 ore", from: (t) => t - 4 * HOUR },
  { id: "ieri", label: "Da ieri", from: (t) => midnight(t, 1) },
  { id: "settimana", label: "Settimana", from: (t) => t - 7 * DAY_MS },
];

/**
 * Periodo di partenza: il più stretto che contiene l'inizio di tutte le ricette che arrivano al
 * giorno del servizio (quelle finite giorni prima si raggiungono scorrendo); se non c'è, «Tutto».
 */
function autoPeriod(planned: { schedule: RecipeSchedule }[], serveT: number): PeriodId {
  const dayStart = midnight(serveT);
  const starts = planned.filter((p) => p.schedule.end.getTime() >= dayStart).map((p) => p.schedule.start.getTime());
  if (starts.length === 0) return "all";
  const first = Math.min(...starts) - 30 * MIN;
  return PERIODS.find((p) => p.from(serveT) <= first)?.id ?? "all";
}

// ─── Asse del tempo con le ore vuote piegate ─────────────────────────────────

interface Piece {
  t0: number;
  t1: number;
  fold: boolean;
  x0: number;
  w: number;
}
interface Axis {
  from: number;
  to: number;
  /** larghezza di tutto l'asse (può superare quella visibile: si scorre) */
  width: number;
  pxPerMin: number;
  pieces: Piece[];
  x: (t: number) => number;
  /** inverso di `x` (istante sotto un punto dell'asse) */
  t: (x: number) => number;
}

/**
 * Asse da `from` a `to` con le ore vuote piegate. La **scala** la decide `view`: il tratto
 * `view.from → view.to` (il periodo scelto) sta esattamente in `view.width` pixel; il resto
 * dell'asse sta fuori e si raggiunge scorrendo.
 */
function makeAxis(
  from: number,
  to: number,
  active: [number, number][],
  foldW: number,
  folds: boolean,
  view: { from: number; to: number; width: number }
): Axis {
  const floorH = (t: number) => Math.floor(t / HOUR) * HOUR;
  const ceilH = (t: number) => Math.ceil(t / HOUR) * HOUR;
  const gaps: [number, number][] = [];
  if (folds) {
    const merged: [number, number][] = [];
    for (const a of [...active].sort((p, q) => p[0] - q[0])) {
      const m = merged[merged.length - 1];
      if (m && a[0] <= m[1]) m[1] = Math.max(m[1], a[1]);
      else merged.push([a[0], a[1]]);
    }
    let cursor = from;
    for (const [a, b] of [...merged, [to, to] as [number, number]]) {
      const g0 = ceilH(Math.max(cursor, from));
      const g1 = floorH(Math.min(a, to));
      if (g1 - g0 >= FOLD_MIN_GAP) gaps.push([g0, g1]);
      cursor = Math.max(cursor, b);
    }
  }
  const pieces: Piece[] = [];
  let t = from;
  for (const [a, b] of gaps) {
    pieces.push({ t0: t, t1: a, fold: false, x0: 0, w: 0 });
    pieces.push({ t0: a, t1: b, fold: true, x0: 0, w: 0 });
    t = b;
  }
  pieces.push({ t0: t, t1: to, fold: false, x0: 0, w: 0 });
  // scala: minuti lineari e pieghe (anche in parte) dentro il periodo visibile
  let viewMin = 0;
  let viewFold = 0;
  for (const p of pieces) {
    const a = Math.max(p.t0, view.from);
    const b = Math.min(p.t1, view.to);
    if (b <= a) continue;
    if (p.fold) viewFold += (foldW * (b - a)) / (p.t1 - p.t0);
    else viewMin += (b - a) / MIN;
  }
  const pxPerMin = Math.max(0.01, (view.width - viewFold) / Math.max(1, viewMin));
  let x0 = 0;
  for (const p of pieces) {
    p.x0 = x0;
    p.w = p.fold ? foldW : ((p.t1 - p.t0) / MIN) * pxPerMin;
    x0 += p.w;
  }
  const width = Math.max(view.width, x0);
  const x = (v: number) => {
    if (v < from) return -((from - v) / MIN) * pxPerMin;
    for (const p of pieces) {
      if (v <= p.t1) return p.x0 + (p.fold ? ((v - p.t0) / (p.t1 - p.t0)) * foldW : ((v - p.t0) / MIN) * pxPerMin);
    }
    return x0 + ((v - to) / MIN) * pxPerMin;
  };
  const tAt = (px: number) => {
    for (const p of pieces) {
      if (px <= p.x0 + p.w) {
        const f = Math.max(0, px - p.x0);
        return p.fold ? p.t0 + (f / Math.max(1, p.w)) * (p.t1 - p.t0) : p.t0 + (f / pxPerMin) * MIN;
      }
    }
    return to;
  };
  return { from, to, width, pxPerMin, pieces, x, t: tAt };
}

const HATCH = {
  backgroundImage: "repeating-linear-gradient(-45deg, var(--color-blu-100) 0 4px, transparent 4px 9px)",
} as const;

/** «≈ 8h», oltre un giorno «≈ 5 gg», oltre due mesi «≈ 5 mesi» */
function foldLabel(ms: number) {
  const h = Math.round(ms / HOUR);
  if (h < 30) return `≈ ${h}h`;
  const d = Math.round(h / 24);
  return d < 60 ? `≈ ${d} gg` : `≈ ${Math.round(d / 30.4)} mesi`;
}

/** Fasce dei giorni, ore, pieghe */
function AxisRow({ axis, compact = false, scrollX = 0 }: { axis: Axis; compact?: boolean; scrollX?: number }) {
  const days: { a: number; b: number; label: string; short: string; alt: boolean; lx: number; room: number }[] = [];
  const d0 = new Date(axis.from);
  d0.setHours(0, 0, 0, 0);
  for (let d = d0.getTime(), k = 0; d < axis.to; k++) {
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const a = axis.x(Math.max(d, axis.from));
    const b = axis.x(Math.min(next.getTime(), axis.to));
    // l'etichetta del giorno non finisce sotto una piega (che contenga la mezzanotte o inizi poco dopo)
    const fold = axis.pieces.find((p) => p.fold && p.x0 + p.w > a && p.x0 < a + 96);
    const day = new Date(Math.max(d, axis.from));
    // il nome del giorno resta attaccato al bordo sinistro finché il giorno è in vista
    const lx = Math.max(fold ? Math.max(8, fold.x0 + fold.w - a + 6) : 8, scrollX - a + 8);
    // spazio per il nome: fino alla fine del giorno o alla prima piega che lo copre
    const cover = axis.pieces.find((p) => p.fold && p.x0 > a + lx && p.x0 < b);
    const room = (cover ? cover.x0 : b) - a - lx - 4;
    days.push({ a, b, label: formatDayLong(day), short: formatDayShort(day), alt: k % 2 === 0, lx, room });
    d = next.getTime();
  }
  const minGap = compact ? 30 : 46;
  const step = [1, 2, 3, 4, 6, 12].find((s) => s * 60 * axis.pxPerMin >= minGap) ?? 12;
  const ticks: { x: number; label: string }[] = [];
  for (const p of axis.pieces) {
    if (p.fold) continue;
    for (let t = Math.ceil(p.t0 / HOUR) * HOUR; t <= p.t1; t += HOUR) {
      const dt = new Date(t);
      const xx = axis.x(t);
      if (dt.getHours() % step || xx - p.x0 < 14 || p.x0 + p.w - xx < 14) continue;
      ticks.push({ x: xx, label: compact ? String(dt.getHours()) : formatClock(dt) });
    }
  }
  return (
    <>
      {!compact &&
        days.map((d) => (
          // i giorni finiti quasi tutti dentro una piega restano senza nome (si scrivevano uno sopra l'altro)
          <div key={d.a} className={clsx("absolute inset-y-0 overflow-hidden", d.alt && "bg-blu-50")} style={{ left: d.a, width: d.b - d.a }}>
            {/* «Venerdì 25/12» se ci sta, altrimenti «ven 25/12», altrimenti niente (mai tagliato) */}
            {d.room >= 60 && (
              <span className="absolute top-1.5 text-xs font-bold whitespace-nowrap first-letter:uppercase" style={{ left: d.lx }}>
                {d.room >= 100 ? d.label : d.short}
              </span>
            )}
          </div>
        ))}
      {axis.pieces
        .filter((p) => p.fold)
        .map((p) => (
          <div key={p.t0} className="absolute inset-y-0 border-x border-blu-200 bg-white" style={{ left: p.x0, width: p.w, ...HATCH }}>
            <span
              className={clsx(
                "absolute left-1/2 -translate-x-1/2 rounded bg-white px-0.5 font-bold whitespace-nowrap text-grigio",
                compact ? "top-0.5 text-[0.5625rem]" : "top-[1.6rem] text-[0.6875rem]"
              )}
            >
              {foldLabel(p.t1 - p.t0)}
            </span>
          </div>
        ))}
      {ticks.map((t) => (
        <span
          key={t.x}
          className={clsx("tabular absolute -translate-x-1/2 whitespace-nowrap text-grigio", compact ? "top-0.5 text-[0.625rem]" : "top-7 text-[0.6875rem]")}
          style={{ left: t.x }}
        >
          {t.label}
        </span>
      ))}
    </>
  );
}

// ─── Barra di una ricetta ────────────────────────────────────────────────────

const SEG_COLOR: Record<StepKind, string> = {
  PREP: "bg-blu-700",
  COOK: "bg-cottura-ink",
  WAIT: "bg-giallo-400",
};

function Track({
  schedule,
  axis,
  height,
  pins = true,
  progress,
}: {
  schedule: RecipeSchedule;
  axis: Axis;
  height: number;
  pins?: boolean;
  progress?: LaneProgress;
}) {
  const x0 = axis.x(schedule.start.getTime());
  const thin = Math.max(3, Math.round(height / 3));
  const segs = schedule.segments;
  return (
    <div className="absolute inset-y-0" style={{ left: x0, width: Math.max(2, axis.x(schedule.end.getTime()) - x0) }}>
      {segs.map((s, i) => {
        const a = axis.x(s.startsAt.getTime()) - x0;
        const b = axis.x(s.endsAt.getTime()) - x0;
        const first = i === 0 || s.pauseBefore > 0;
        const last = i === segs.length - 1 || segs[i + 1].pauseBefore > 0;
        const wait = s.kind === "WAIT";
        const isDone = progress?.state === "cooked" || (!!progress && i < progress.done);
        const isNow = progress?.state === "live" && i === progress.done;
        const pa = s.pauseBefore > 0 ? axis.x(s.startsAt.getTime() - s.pauseBefore * MIN) - x0 : 0;
        return (
          <span key={i}>
            {s.pauseBefore > 0 && (
              <span className="absolute border-t-2 border-dotted border-blu-250" style={{ left: pa, width: Math.max(0, a - pa), top: height / 2 - 1 }} />
            )}
            <span
              className={clsx(
                "absolute",
                SEG_COLOR[s.kind],
                !wait && !last && "border-r-[1.5px] border-white",
                first && (wait ? "rounded-l-[3px]" : "rounded-l-md"),
                last && (wait ? "rounded-r-[3px]" : "rounded-r-md"),
                last && schedule.overshoot && "ring-2 ring-rosa",
                // fatto = sbiadito (è un segmento colorato, non testo); adesso = anello arancio
                isDone && "opacity-35",
                isNow && "z-[1] ring-2 ring-arancio-pieno"
              )}
              style={{ left: a, width: Math.max(s.mins > 0 ? 3 : 2, b - a), top: wait ? (height - thin) / 2 : 0, height: wait ? thin : height }}
            />
            {pins && s.pinned && (
              <span
                className={clsx(
                  "absolute flex -translate-x-1/2 items-center justify-center rounded-full text-white ring-2 ring-white",
                  s.conflict > 0 ? "bg-rosa" : "bg-blu-950"
                )}
                style={{ left: a, top: (height - 16) / 2, width: 16, height: 16 }}
              >
                <Pin className="size-2.5" strokeWidth={2.6} aria-hidden />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

// ─── Orologio ────────────────────────────────────────────────────────────────

const TICK = 60_000;
function subscribeClock(cb: () => void) {
  const id = setInterval(cb, TICK / 2);
  return () => clearInterval(id);
}
/** Orologio al minuto (null sul server): linea «Adesso» e conto alla rovescia della modalità cucina */
export function useMinuteClock(): number | null {
  const tick = useSyncExternalStore(subscribeClock, () => Math.floor(Date.now() / TICK), () => null);
  return tick == null ? null : tick * TICK;
}

// ─── Timeline ────────────────────────────────────────────────────────────────

interface Planned {
  recipe: TimelineRecipe;
  schedule: RecipeSchedule;
}

export function CookTimeline({
  recipes,
  schedules,
  serveAt,
  progress,
  onShift,
  onChangeStep,
  onResetAll,
  previewStep,
  onOpenCard,
}: {
  recipes: TimelineRecipe[];
  schedules: Map<number, RecipeSchedule>;
  serveAt: Date;
  /** Avanzamento di ogni ricetta (passi fatti, stato), mostrato sulle barre */
  progress?: Map<number, LaneProgress>;
  /** Sposta tutta la ricetta di N minuti */
  onShift: (recipeId: number, deltaMins: number) => void;
  /** Ora fissa (null = toglila) e/o durata (null = quella della ricetta) di un passo */
  onChangeStep: (recipeId: number, stepIdx: number, change: StepChange) => void;
  onResetAll: (recipeId: number) => void;
  /** Orari della ricetta con quella modifica (anteprima nell'editor) */
  previewStep: (recipeId: number, stepIdx: number, change: StepChange) => RecipeSchedule | null;
  /** «Apri in Cucina»: passa alla vista Cucina sulla card della ricetta */
  onOpenCard?: (recipeId: number) => void;
}) {
  const now = useMinuteClock();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // periodo scelto a mano (null = quello di partenza, `autoPeriod`)
  const [chosenPeriod, setChosenPeriod] = useState<PeriodId | null>(null);
  const [editing, setEditing] = useState(false);
  const [boxW, setBoxW] = useState(0);
  const [phoneView, setPhoneView] = useLocalStore<PhoneView>(PHONE_VIEW_KEY, "lista", parsePhoneView);

  // larghezza del contenitore (decide disposizione e scala): ResizeObserver con ref a callback
  const roRef = useRef<ResizeObserver | null>(null);
  const measure = useCallback((el: HTMLElement | null) => {
    roRef.current?.disconnect();
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)));
    ro.observe(el);
    roRef.current = ro;
  }, []);

  const phone = boxW > 0 && boxW < PHONE_BELOW;
  const side = boxW >= SIDE_FROM;

  // ricette con dei tempi; le veloci e quelle senza minuti stanno in fondo come chip
  const planned = useMemo<Planned[]>(
    () =>
      recipes
        .filter((r) => !r.quick && (schedules.get(r.id)?.leadMins ?? 0) > 0)
        .map((r) => ({ recipe: r, schedule: schedules.get(r.id)! }))
        .sort((a, b) => a.schedule.start.getTime() - b.schedule.start.getTime()),
    [recipes, schedules]
  );
  const untimed = recipes.filter((r) => r.quick || (schedules.get(r.id)?.leadMins ?? 0) === 0);
  const selected = planned.find((p) => p.recipe.id === selectedId) ?? null;

  const serveT = serveAt.getTime();

  // finestra di tempo del periodo scelto
  const { allFrom, allTo } = useMemo(() => {
    let min = serveT;
    let max = serveT;
    for (const p of planned) {
      min = Math.min(min, p.schedule.start.getTime());
      max = Math.max(max, p.schedule.end.getTime());
    }
    return { allFrom: Math.floor((min - 30 * MIN) / HOUR) * HOUR, allTo: Math.ceil((max + 30 * MIN) / HOUR) * HOUR };
  }, [planned, serveT]);
  const period: PeriodId = chosenPeriod ?? autoPeriod(planned, serveT);
  const contentTo = Math.max(allTo, serveT + HOUR);
  // tratto che sta in una schermata (la scala); il resto si raggiunge scorrendo
  const win = useMemo(() => {
    const p = PERIODS.find((x) => x.id === period);
    // un periodo più largo di tutte le ricette mostrerebbe solo vuoto: lì vale «Tutto»
    const from = p ? Math.max(allFrom, p.from(serveT)) : allFrom;
    if (period === "4h") return { from, to: Math.max(serveT + HOUR, Math.min(contentTo, serveT + 3 * HOUR)) };
    return { from, to: contentTo };
  }, [period, serveT, allFrom, contentTo]);

  // tratti «attivi» (preparazione e cottura) per decidere cosa piegare
  const active = useMemo(() => {
    const out: [number, number][] = [[serveT - HOUR, serveT + 30 * MIN]];
    if (now != null) out.push([now - 30 * MIN, now + 30 * MIN]);
    for (const p of planned)
      for (const s of p.schedule.segments)
        if (s.kind !== "WAIT" && s.mins > 0) out.push([s.startsAt.getTime() - 45 * MIN, s.endsAt.getTime() + 45 * MIN]);
    return out;
  }, [planned, serveT, now]);

  const panelOpen = !!selected && side;
  const tlWidth = Math.max(240, (boxW || 900) - (panelOpen ? PANEL_W + PANEL_GAP : 0) - 2);
  const axis = useMemo(
    () => makeAxis(allFrom, contentTo, active, 44, !editing, { from: win.from, to: win.to, width: tlWidth }),
    [allFrom, contentTo, win, tlWidth, active, editing]
  );

  const select = (id: number) => setSelectedId((cur) => (cur === id ? null : id));

  const panel = selected && (
    <RecipePlanPanel
      key={selected.recipe.id}
      recipe={selected.recipe}
      schedule={selected.schedule}
      serveAt={serveAt}
      progress={progress?.get(selected.recipe.id)}
      onOpenCard={onOpenCard && (() => onOpenCard(selected.recipe.id))}
      onClose={() => setSelectedId(null)}
      onShift={(d) => onShift(selected.recipe.id, d)}
      onChangeStep={(i, change) => onChangeStep(selected.recipe.id, i, change)}
      onResetAll={() => onResetAll(selected.recipe.id)}
      preview={(i, change) => previewStep(selected.recipe.id, i, change)}
    />
  );

  return (
    <section ref={measure} className="flex min-w-0 flex-col gap-3">
      {boxW === 0 ? null : phone ? (
        // 13.16 · telefono: da leggere, «Lista» (agenda) o «Timeline» compatta; si cambia da iPad o PC
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-(length:--fs-sec) font-bold">Programma</h2>
            <Segmented<PhoneView>
              label="Programma come lista o timeline"
              value={phoneView}
              onChange={setPhoneView}
              options={[
                { value: "lista", label: "Lista" },
                { value: "timeline", label: "Timeline" },
              ]}
            />
          </div>
          {phoneView === "lista" ? (
            <PhoneAgenda planned={planned} now={now} progress={progress} onOpen={onOpenCard} />
          ) : (
            <div className="min-w-0 overflow-hidden rounded-card border border-blu-150 bg-white">
              <div className="border-b border-blu-150 px-2.5 py-2">
                <Segmented<PeriodId>
                  label="Periodo da mostrare"
                  value={period}
                  onChange={setChosenPeriod}
                  className="w-full [&>*]:flex-1 [&>*]:px-1"
                  options={[...PERIODS.map((p) => ({ value: p.id, label: p.label })), { value: "all" as PeriodId, label: "Tutto" }]}
                />
              </div>
              <Board
                planned={planned}
                axis={axis}
                viewW={tlWidth}
                viewFrom={win.from}
                period={period}
                serveAt={serveAt}
                now={now}
                selectedId={null}
                editing={false}
                compact
                progress={progress}
                onSelect={(id) => onOpenCard?.(id)}
                onShift={onShift}
              />
            </div>
          )}
        </>
      ) : (
        <div className={clsx("flex min-w-0", !side && "flex-col")}>
          <div className="min-w-0 flex-1 overflow-hidden rounded-card border border-blu-150 bg-white">
            {/* testata: su una riga se ci sta tutto (≥ 960px di timeline), altrimenti due righe fisse:
                titolo · «Sposta orari» sopra, periodo · legenda sotto (niente bottone che va a capo da solo) */}
            {(() => {
              const periodPick = (
                <Segmented<PeriodId>
                  label="Periodo da mostrare"
                  value={period}
                  onChange={setChosenPeriod}
                  options={[...PERIODS.map((p) => ({ value: p.id, label: p.label })), { value: "all" as PeriodId, label: "Tutto" }]}
                />
              );
              const move = (
                <Button size="sm" variant={editing ? "tonal" : "secondary"} icon={<Move />} onClick={() => setEditing((e) => !e)} aria-pressed={editing}>
                  {editing ? "Fine" : "Sposta orari"}
                </Button>
              );
              const title = <h2 className="text-(length:--fs-sec) font-bold">Programma</h2>;
              return tlWidth >= 960 ? (
                <div className="flex items-center gap-3 border-b border-blu-150 px-(--pad) py-2.5">
                  {title}
                  <Legend />
                  <span className="flex-1" />
                  {periodPick}
                  {move}
                </div>
              ) : (
                <div className="flex flex-col gap-2 border-b border-blu-150 px-(--pad) py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    {title}
                    {move}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    {periodPick}
                    <Legend />
                  </div>
                </div>
              );
            })()}
            {editing && (
              <p className="border-b border-blu-150 bg-blu-100 px-(--pad) py-2 text-[0.875rem]">
                Trascina una barra per spostare la ricetta (scatti di 5 min).
              </p>
            )}
            <Board
              planned={planned}
              axis={axis}
              viewW={tlWidth}
              viewFrom={win.from}
              period={period}
              serveAt={serveAt}
              now={now}
              selectedId={selectedId}
              editing={editing}
              progress={progress}
              onSelect={select}
              onShift={onShift}
            />
          </div>
          {/* pannello della ricetta: a destra entra scorrendo, sotto si apre in altezza */}
          {side ? (
            <div
              className="shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
              style={{ width: panelOpen ? PANEL_W + PANEL_GAP : 0 }}
            >
              <div className="h-full pl-(--gap)" style={{ width: PANEL_W + PANEL_GAP }}>
                {panel}
              </div>
            </div>
          ) : (
            <div className={clsx("grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none", selected ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="min-h-0 overflow-hidden">{selected && <div className="pt-(--gap)">{panel}</div>}</div>
            </div>
          )}
        </div>
      )}


      {untimed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-(length:--fs-meta) text-grigio">
          <span className="font-semibold">Senza tempi:</span>
          {untimed.map((r) =>
            r.quick ? (
              <QuickRecipeTag key={r.id} label={r.name} />
            ) : (
              <span key={r.id} className="rounded-full bg-blu-100 px-2 py-0.5 font-semibold text-blu-800">
                {r.name}
              </span>
            )
          )}
        </div>
      )}
    </section>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-grigio">
      {(["PREP", "COOK", "WAIT"] as StepKind[]).map((k) => (
        <span key={k} className="flex items-center gap-1">
          <span className={clsx("w-2.5 rounded-sm", SEG_COLOR[k], k === "WAIT" ? "h-1" : "h-2.5")} />
          {STEP_KIND_LABEL[k]}
        </span>
      ))}
      <span className="flex items-center gap-1">
        <span className="w-3 border-t-2 border-dotted border-blu-250" /> Pausa
      </span>
      <span className="flex items-center gap-1">
        <span className="flex size-3.5 items-center justify-center rounded-full bg-blu-950 text-white">
          <Pin className="size-2" strokeWidth={2.6} aria-hidden />
        </span>
        Ora fissa
      </span>
    </div>
  );
}

// ─── Tavola (iPad e PC) ──────────────────────────────────────────────────────

function Board({
  planned,
  axis,
  viewW,
  viewFrom,
  period,
  serveAt,
  now,
  selectedId,
  editing,
  progress,
  onSelect,
  onShift,
  compact = false,
}: {
  planned: Planned[];
  axis: Axis;
  /** larghezza visibile (quella del periodo); l'asse può essere più largo e scorre */
  viewW: number;
  viewFrom: number;
  period: PeriodId;
  serveAt: Date;
  now: number | null;
  selectedId: number | null;
  editing: boolean;
  progress?: Map<number, LaneProgress>;
  onSelect: (id: number) => void;
  onShift: (recipeId: number, deltaMins: number) => void;
  /** Telefono: corsie più basse (il tocco porta alla card in Cucina, niente pannello) */
  compact?: boolean;
}) {
  const laneH = compact ? LANE_H_COMPACT : LANE_H;
  const scroller = useRef<HTMLDivElement | null>(null);
  const [scrollX, setScrollX] = useState(0);
  // istante sul bordo sinistro: cambiando larghezza o pieghe resta in vista lo stesso momento
  const leftT = useRef<number | null>(null);
  const lastPeriod = useRef<PeriodId | null>(null);
  const frame = useRef(0);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (lastPeriod.current !== period || leftT.current == null) {
      // periodo nuovo (o prima apertura): si parte dal suo inizio, cioè scorsa fino al servizio
      lastPeriod.current = period;
      el.scrollLeft = axis.x(viewFrom);
    } else {
      el.scrollLeft = axis.x(leftT.current);
    }
    leftT.current = axis.t(el.scrollLeft);
  }, [axis, period, viewFrom]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    leftT.current = axis.t(el.scrollLeft);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => setScrollX(el.scrollLeft));
  };

  /** Fa scorrere fino alla barra di una ricetta (chip sul nome quando è fuori vista) */
  const reveal = (x0: number, x1: number) => {
    const el = scroller.current;
    if (!el) return;
    const left = x1 - x0 < viewW - 64 ? (x0 + x1) / 2 - viewW / 2 : x0 - 24;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
  };

  // col mouse si scorre anche trascinando lo sfondo (dita e trackpad scorrono da soli)
  const pan = useRef<{ x: number; sl: number; moved: boolean; id: number } | null>(null);
  const swallow = useRef(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-bar-drag],button")) return;
    pan.current = { x: e.clientX, sl: e.currentTarget.scrollLeft, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pan.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    if (!p.moved && Math.abs(dx) > 4) {
      p.moved = true;
      e.currentTarget.setPointerCapture(p.id);
    }
    if (p.moved) e.currentTarget.scrollLeft = p.sl - dx;
  };
  const onPointerUp = () => {
    if (pan.current?.moved) swallow.current = true;
    pan.current = null;
  };

  const serveX = axis.x(serveAt.getTime());
  const nowX = now != null && now >= axis.from && now <= axis.to ? axis.x(now) : null;
  const canLeft = scrollX > 4;
  const canRight = scrollX + viewW < axis.width - 4;
  return (
    <div className="relative" style={{ width: viewW }}>
      <div
        ref={scroller}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          if (swallow.current) {
            swallow.current = false;
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        className="overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin]"
      >
        <div className="relative" style={{ width: axis.width }}>
          {/* asse */}
          <div className="relative h-12 border-b border-blu-150">
            <AxisRow axis={axis} scrollX={scrollX} />
            {nowX != null && now != null && (
              <span
                className="tabular absolute top-[1.55rem] z-[2] -translate-x-full rounded-md bg-blu-600 px-1.5 py-px text-[0.6875rem] font-bold whitespace-nowrap text-white"
                style={{ left: nowX - 3 }}
              >
                Adesso {formatClock(new Date(now))}
              </span>
            )}
            <span
              className="tabular absolute top-1 z-[2] flex -translate-x-full items-center gap-1 rounded-md bg-blu-950 px-1.5 py-px text-[0.6875rem] font-bold whitespace-nowrap text-white"
              style={{ left: serveX - 3 }}
            >
              <AlarmClock className="size-3" aria-hidden /> Servizio {formatClock(serveAt)}
            </span>
          </div>
          {!editing && <BusyStrip planned={planned} axis={axis} scrollX={scrollX} viewW={viewW} />}
          {/* corsie */}
          <div className="relative" style={{ height: planned.length * laneH }}>
            {axis.pieces
              .filter((p) => p.fold)
              .map((p) => (
                <div key={p.t0} className="absolute inset-y-0 border-x border-blu-150 opacity-60" style={{ left: p.x0, width: p.w, ...HATCH }} />
              ))}
            {planned.map((p, i) => (
              <Lane
                key={p.recipe.id}
                item={p}
                axis={axis}
                view={{ left: scrollX, right: scrollX + viewW }}
                serveAt={serveAt}
                top={i * laneH}
                compact={compact}
                selected={p.recipe.id === selectedId}
                editing={editing}
                progress={progress?.get(p.recipe.id)}
                onSelect={onSelect}
                onShift={onShift}
                onReveal={reveal}
              />
            ))}
            {nowX != null && <span className="pointer-events-none absolute inset-y-0 z-[3] w-0.5 bg-blu-600" style={{ left: nowX }} />}
            <span className="pointer-events-none absolute inset-y-0 z-[3] w-0.5 bg-blu-950" style={{ left: serveX }} />
          </div>
        </div>
      </div>
      {/* ombre ai lati: c'è altro da scorrere (ombre e non sfumature: i nomi stanno sul bordo) */}
      <span
        aria-hidden
        className={clsx("pointer-events-none absolute inset-y-0 left-0 z-[5] w-2.5 bg-linear-to-r from-blu-950/15 to-transparent transition-opacity", canLeft ? "opacity-100" : "opacity-0")}
      />
      <span
        aria-hidden
        className={clsx("pointer-events-none absolute inset-y-0 right-0 z-[5] w-2.5 bg-linear-to-l from-blu-950/15 to-transparent transition-opacity", canRight ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}

function Lane({
  item,
  axis,
  view,
  serveAt,
  top,
  selected,
  editing,
  progress,
  onSelect,
  onShift,
  onReveal,
  compact = false,
}: {
  item: Planned;
  axis: Axis;
  /** tratto dell'asse in vista (pixel) */
  view: { left: number; right: number };
  serveAt: Date;
  top: number;
  selected: boolean;
  editing: boolean;
  progress?: LaneProgress;
  onSelect: (id: number) => void;
  onShift: (recipeId: number, deltaMins: number) => void;
  onReveal: (x0: number, x1: number) => void;
  compact?: boolean;
}) {
  const { recipe, schedule } = item;
  const [drag, setDrag] = useState<{ startX: number; mins: number; moved: boolean } | null>(null);
  // dopo un trascinamento il click che segue il rilascio non deve aprire il pannello
  const [swallowClick, setSwallowClick] = useState(false);
  const x0 = axis.x(schedule.start.getTime());
  const x1 = axis.x(schedule.end.getTime());
  const dx = drag ? drag.mins * axis.pxPerMin : 0;
  const liveStart = drag ? new Date(schedule.start.getTime() + drag.mins * MIN) : schedule.start;
  const liveEnd = drag ? new Date(schedule.end.getTime() + drag.mins * MIN) : schedule.end;
  const late = liveEnd.getTime() > serveAt.getTime();
  // nome sopra l'inizio della barra; se la barra è verso destra, allineato alla sua fine; se è
  // fuori vista, attaccato al bordo da cui si arriva, con il chip che fa scorrere fino a lei
  const bx0 = x0 + dx;
  const bx1 = x1 + dx;
  const off = bx1 < view.left + 24 ? "left" : bx0 > view.right - 24 ? "right" : null;
  // il nome resta sempre dentro la parte visibile: allineato a destra solo se la barra parte
  // nell'ultimo tratto della vista (240px, meno sul telefono), larghezza massima fino al bordo
  const viewW = view.right - view.left;
  const alignRight = off === "right" || (!off && bx0 > view.right - Math.min(240, viewW * 0.45));
  const labelLeft = off === "left" ? view.left + 8 : Math.max(view.left + 8, bx0);
  const labelEnd = Math.min(off ? view.right : bx1, view.right) - 8;
  const labelStyle = alignRight
    ? { right: axis.width - labelEnd, maxWidth: Math.max(80, labelEnd - view.left - 8) }
    : { left: labelLeft, maxWidth: Math.max(80, view.right - labelLeft - 8) };
  const span = formatSpan(liveStart, liveEnd, serveAt);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${recipe.name}: ${formatSpan(schedule.start, schedule.end, serveAt)}`}
      onClick={() => {
        if (swallowClick) {
          setSwallowClick(false);
          return;
        }
        onSelect(recipe.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(recipe.id);
        }
      }}
      className={clsx(
        "absolute inset-x-0 cursor-pointer border-b border-blu-100 outline-none focus-visible:ring-[3px] focus-visible:ring-blu-600/35 focus-visible:ring-inset",
        selected ? "bg-blu-100" : "bg-white hover:bg-blu-50"
      )}
      style={{ top, height: compact ? LANE_H_COMPACT : LANE_H }}
    >
      <span
        className="absolute top-1 z-[4] flex items-baseline gap-1.5 rounded bg-inherit px-1 text-[0.8125rem] leading-tight font-bold"
        style={labelStyle}
      >
        <span className="truncate">{recipe.name}</span>
        {off ? (
          <button
            type="button"
            aria-label={`Mostra ${recipe.name} sulla timeline: ${span}`}
            onClick={(e) => {
              e.stopPropagation();
              onReveal(x0, x1);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className={clsx(
              "hit-44 tabular relative inline-flex shrink-0 items-center gap-0.5 self-center rounded-full px-1.5 py-px text-xs font-semibold hover:bg-blu-150",
              late ? "bg-rosa-50 text-rosa" : "bg-blu-120 text-blu-800"
            )}
          >
            {off === "left" && <ChevronLeft className="size-3.5" aria-hidden />}
            {span}
            {off === "right" && <ChevronRight className="size-3.5" aria-hidden />}
          </button>
        ) : (
          <span className={clsx("tabular shrink-0 text-xs font-semibold", late ? "text-rosa" : "text-grigio")}>{span}</span>
        )}
        {schedule.segments.some((s) => s.conflict > 0) && (
          <TriangleAlert className="size-3.5 shrink-0 self-center text-rosa" aria-label="Due ore fisse non ci stanno" />
        )}
        <ProgressChip progress={progress} total={schedule.segments.length} />
      </span>
      <div
        data-bar-drag={editing || undefined}
        className={clsx("absolute inset-x-0", compact ? "top-[1.3rem] h-[13px]" : "top-6 h-[18px]", editing && "cursor-grab touch-none active:cursor-grabbing")}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        onPointerDown={
          editing
            ? (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ startX: e.clientX, mins: 0, moved: false });
              }
            : undefined
        }
        onPointerMove={
          editing && drag
            ? (e) => {
                const mins = snapMinutes((e.clientX - drag.startX) / axis.pxPerMin);
                const moved = drag.moved || Math.abs(e.clientX - drag.startX) > 4;
                if (mins !== drag.mins || moved !== drag.moved) setDrag({ ...drag, mins, moved });
              }
            : undefined
        }
        onPointerUp={
          editing && drag
            ? () => {
                if (drag.mins !== 0) onShift(recipe.id, drag.mins);
                if (drag.moved) setSwallowClick(true);
                setDrag(null);
              }
            : undefined
        }
        onPointerCancel={() => setDrag(null)}
      >
        <Track schedule={schedule} axis={axis} height={compact ? 13 : 18} progress={progress} />
      </div>
    </div>
  );
}

/** «3/4» (passo in corso) o «✓ fatta» accanto al nome della ricetta */
function ProgressChip({ progress, total }: { progress?: LaneProgress; total: number }) {
  if (!progress || progress.state === "todo") return null;
  const cooked = progress.state === "cooked";
  return (
    <span
      className={clsx(
        "tabular inline-flex shrink-0 items-center gap-0.5 self-center rounded-full px-1.5 py-px text-[0.6875rem] font-bold",
        cooked ? "bg-verde-50 text-verde" : "bg-blu-120 text-blu-800"
      )}
    >
      {cooked ? (
        <>
          <Check className="size-3" strokeWidth={2.6} aria-hidden /> fatta
        </>
      ) : progress.done >= total ? (
        <>
          <Check className="size-3" strokeWidth={2.6} aria-hidden /> {total}/{total}
        </>
      ) : (
        `${progress.done + 1}/${total}`
      )}
    </span>
  );
}

/** «Mani occupate»: quante preparazioni si sovrappongono (passi di tipo Preparazione) */
function BusyStrip({ planned, axis, scrollX, viewW }: { planned: Planned[]; axis: Axis; scrollX: number; viewW: number }) {
  const STEP = 5 * MIN;
  const bars: { x: number; w: number; c: number }[] = [];
  let peak = { c: 0, t: 0 };
  const preps = planned.flatMap((p) => p.schedule.segments.filter((s) => s.kind === "PREP" && s.mins > 0));
  for (let t = axis.from; t < axis.to; t += STEP) {
    let c = 0;
    for (const s of preps) if (s.startsAt.getTime() <= t && t < s.endsAt.getTime()) c++;
    if (!c) continue;
    if (c > peak.c) peak = { c, t };
    const a = axis.x(t);
    bars.push({ x: a, w: Math.max(1, axis.x(t + STEP) - a), c });
  }
  return (
    <div className="relative h-9 border-b border-blu-150" title="Quante preparazioni hai da fare nello stesso momento">
      <span className="absolute top-1 z-[2] rounded bg-white px-1 text-[0.6875rem] font-bold text-grigio" style={{ left: scrollX + 8 }}>
        Mani occupate
      </span>
      {bars.map((b) => (
        <span
          key={b.x}
          className={clsx("absolute bottom-0", b.c >= 3 ? "bg-blu-800" : b.c === 2 ? "bg-blu-600" : "bg-blu-250")}
          style={{ left: b.x, width: b.w, height: Math.min(4, b.c) * 7 }}
        />
      ))}
      {/* il momento più pieno solo se è in vista (spostato sul bordo direbbe un'ora sbagliata) */}
      {peak.c > 1 && axis.x(peak.t) > scrollX + 150 && axis.x(peak.t) < scrollX + viewW - 70 && (
        <span
          className="tabular absolute top-1 z-[2] -translate-x-1/2 rounded-md border border-blu-200 bg-white px-1 text-[0.6875rem] font-bold whitespace-nowrap text-blu-800"
          style={{ left: axis.x(peak.t) }}
        >
          {formatClock(new Date(peak.t))} · {peak.c} insieme
        </span>
      )}
    </div>
  );
}

// ─── Telefono: agenda da leggere ─────────────────────────────────────────────

/**
 * 13.16 · Sul telefono il Programma è **informativo**: «Adesso / Prossimi passi» e le ricette in ordine di inizio,
 * raggruppate per giorno, senza barre (una timeline larga 350px non si legge). Il tocco porta alla
 * card della ricetta nella vista Cucina, dove restano le modifiche al volo.
 */
function PhoneAgenda({
  planned,
  now,
  progress,
  onOpen,
}: {
  planned: Planned[];
  now: number | null;
  progress?: Map<number, LaneProgress>;
  onOpen?: (recipeId: number) => void;
}) {
  // «Adesso» e «Poi»: passi del programma (non l'avanzamento spuntato) in corso e i prossimi
  const steps = planned.flatMap((p) => p.schedule.segments.filter((s) => s.mins > 0).map((s) => ({ name: p.recipe.name, s })));
  const live = now != null ? steps.filter(({ s }) => s.kind !== "WAIT" && s.startsAt.getTime() <= now && now < s.endsAt.getTime()) : [];
  const next =
    now != null ? steps.filter(({ s }) => s.startsAt.getTime() > now).sort((a, b) => a.s.startsAt.getTime() - b.s.startsAt.getTime()).slice(0, 2) : [];

  const row = (k: string, at: Date | null, name: string, s: (typeof steps)[number]["s"]) => (
    <li key={k} className="grid grid-cols-[3.75rem_1fr_auto] items-center gap-2 border-b border-blu-100 px-3 py-2 last:border-0">
      <span className="tabular leading-tight font-bold">
        {/* un passo di un altro giorno porta il giorno sopra l'ora */}
        {at && now != null && at.toDateString() !== new Date(now).toDateString() && (
          <small className="block text-[0.6875rem] font-semibold whitespace-nowrap text-grigio">{formatDayShort(at)}</small>
        )}
        {at ? formatClock(at) : "ora"}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-bold text-blu-700">{name}</span>
        <span className="block truncate text-[0.875rem]">{s.text}</span>
      </span>
      <span
        className={clsx(
          "rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
          s.kind === "COOK" ? "bg-cottura-50 text-cottura-ink" : s.kind === "WAIT" ? "bg-giallo-100 text-giallo-ink" : "bg-blu-120 text-blu-800"
        )}
      >
        {s.kind === "WAIT" || s.mins >= 60 ? `fino ${formatClock(s.endsAt)}` : formatMinutes(s.mins)}
      </span>
    </li>
  );
  const caption = "border-b border-blu-150 bg-blu-50 px-3 py-1.5 text-[0.6875rem] font-bold tracking-[0.06em] text-grigio uppercase";

  // ricette per giorno di inizio (già in ordine di inizio)
  const days: { key: string; day: Date; items: Planned[] }[] = [];
  for (const p of planned) {
    const key = p.schedule.start.toDateString();
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(p);
    else days.push({ key, day: p.schedule.start, items: [p] });
  }

  return (
    <div className="flex flex-col gap-3">
      {(live.length > 0 || next.length > 0) && (
        <div className="overflow-hidden rounded-card border border-blu-150 bg-white">
          {live.length > 0 && (
            <>
              <p className={caption}>Adesso</p>
              <ul>{live.slice(0, 2).map(({ name, s }) => row(`l${name}${s.stepIdx}`, null, name, s))}</ul>
            </>
          )}
          {next.length > 0 && (
            <>
              <p className={caption}>Prossimi passi</p>
              <ul>{next.map(({ name, s }) => row(`n${name}${s.stepIdx}`, s.startsAt, name, s))}</ul>
            </>
          )}
        </div>
      )}
      <div className="overflow-hidden rounded-card border border-blu-150 bg-white">
        {days.map((d) => (
          <section key={d.key}>
            <h3 className={clsx(caption, "first-letter:uppercase")}>{formatDayLong(d.day)}</h3>
            <ul>
              {d.items.map((p) => {
                const pr = progress?.get(p.recipe.id);
                return (
                  <li key={p.recipe.id} className="border-b border-blu-100 last:border-0">
                    <button
                      type="button"
                      onClick={() => onOpen?.(p.recipe.id)}
                      disabled={!onOpen}
                      className="flex min-h-11 w-full min-w-0 items-center gap-2 px-3 py-2 text-left enabled:hover:bg-blu-50"
                    >
                      <span className={clsx("tabular w-[6.5rem] shrink-0 text-[0.8125rem] font-semibold", p.schedule.overshoot ? "text-rosa" : "text-grigio")}>
                        {formatClock(p.schedule.start)} → {formatClock(p.schedule.end)}
                        {p.schedule.end.toDateString() !== p.schedule.start.toDateString() && (
                          <small className="block text-[0.6875rem] whitespace-nowrap">fino a {formatDayShort(p.schedule.end)}</small>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-bold">{p.recipe.name}</span>
                      <ProgressChip progress={pr} total={p.schedule.segments.length} />
                      {onOpen && <ChevronRight className="size-4 shrink-0 text-grigio" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
