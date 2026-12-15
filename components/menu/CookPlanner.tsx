"use client";
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { AlarmClock, CalendarClock } from "lucide-react";
import { Banner } from "@/components/ds/Feedback";
import { Segmented } from "@/components/ds/Controls";
import { PageHeader } from "@/components/ds/PageHeader";
import { MenuCookMode, cookStateOf, useMenuCooked, type CookIngredient } from "@/components/menu/MenuCookMode";
import { CookTimeline, useMinuteClock, type LaneProgress } from "@/components/menu/CookTimeline";
import { resolveServeAt } from "@/lib/cook-schedule";
import { useLocalStore } from "@/lib/local-store";
import { useRecipesProgress } from "@/lib/recipe-progress";
import { isCooking, useCookingSession } from "@/lib/cooking-session";
import { formatMinutes } from "@/lib/types";
import type { StepIngredientLink } from "@/lib/step-ingredients";
import {
  formatClock,
  parseStepMins,
  parseStepPins,
  scheduleFor,
  serializeStepMins,
  serializeStepPins,
  shiftRecipe,
  withStepMins,
  type RecipeSchedule,
  type TimelineRecipe,
  type TimelineStep,
  formatDayShort,
} from "@/lib/cook-timeline";

// Wrapper della modalità cucina: possiede gli orari pianificati di ogni ricetta — inizio deciso
// a mano (MenuRecipe.cookStartAt) e ore fissate sui passi (MenuRecipe.stepPins), salvati con
// PATCH /api/menus/[id]/schedule — e li condivide fra le due viste. Regola in lib/cook-timeline.ts:
// il servizio vale finché l'admin non decide un orario, poi comandano i suoi.
//
// Strada C (15/12/2026, prototipo docs/design/schermate/9-cucina-c.html): due viste,
// **Programma** (pianificare: timeline a tutta larghezza + pannello della ricetta, avanzamento
// sulle barre) e **Cucina** (cucinare: le card di MenuCookMode). Si apre su Cucina il giorno del
// servizio o se una ricetta del menù è già in «Sto cucinando», altrimenti su Programma; la scelta
// fatta a mano resta per la scheda (sessionStorage). Sopra le viste, una riga di riepilogo:
// servizio e conto alla rovescia, quante in corso / da iniziare / cucinate, il prossimo passo.

interface CookRecipe extends TimelineRecipe {
  cookCount: number;
  categories?: { name: string; color: string }[];
  tags?: string[];
  scaleFactor?: number;
  /** Ingredienti della ricetta, quantità già scalate sulle porzioni del menù */
  ingredients?: CookIngredient[];
  /** Come TimelineStep, più i legami con gli ingredienti (mostrati nello stepper) */
  steps: (TimelineStep & { stepIngredients?: StepIngredientLink[] })[];
}

interface Plan {
  cookStartAt: string | null;
  stepPins: unknown;
  /** Durate dei passi cambiate per questo menù */
  stepMins: unknown;
}

/** Modifica di un passo dal pannello: ora fissa (null = togli) e/o durata (null = quella della ricetta) */
export interface StepChange {
  at?: Date | null;
  mins?: number | null;
}

type View = "programma" | "cucina";
const parseView = (raw: string): View | "" => {
  const v: unknown = JSON.parse(raw);
  return v === "programma" || v === "cucina" ? v : "";
};

const noopSubscribe = () => () => {};

/** «tra 3h 20min», «tra 2 giorni»; null se il servizio è passato */
function untilLabel(ms: number): string | null {
  if (ms <= 0) return null;
  const mins = Math.round(ms / 60_000);
  if (mins >= 36 * 60) return `tra ${Math.round(mins / (24 * 60))} giorni`;
  return `tra ${formatMinutes(Math.max(1, mins))}`;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * Un blocco della fila 13.12: etichetta piccola sopra, valore grande e dettaglio. Su iPad e PC i
 * blocchi si dividono tutta la larghezza e il dettaglio sta a destra del valore; sul telefono (sotto
 * i 600px di contenitore) restano stretti col dettaglio sotto. Filetto a sinistra fra un blocco e l'altro.
 */
function InfoBlock({ label, value, sub }: { label: ReactNode; value: string; sub: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 border-l border-blu-200 px-2.5 first:border-l-0 first:pl-0 @min-[600px]:px-6">
      <dt className="flex items-center gap-1 text-[0.6875rem] font-bold tracking-[0.06em] whitespace-nowrap text-grigio uppercase">{label}</dt>
      <dd className="flex min-w-0 flex-col @min-[600px]:flex-row @min-[600px]:flex-wrap @min-[600px]:items-baseline @min-[600px]:gap-x-2">
        <span className="tabular text-[1.125rem] leading-tight font-bold whitespace-nowrap @min-[600px]:text-[1.375rem]">{value}</span>
        <span className="truncate text-(length:--fs-meta) text-grigio">{sub}</span>
      </dd>
    </div>
  );
}

/**
 * 13.12 · modalità cucina: testata con «Programma | Cucina» e le due viste. Sotto la testata, al posto
 * del riquadro bianco con tutto su una riga (15/12/2026: troppe cose, l'ultima finiva troncata), una
 * **fila di blocchi** senza sfondo separati da filetti verticali: Servizio (ora grande, giorno sotto),
 * quanto manca, quando si inizia (o quante in corso). Etichetta piccola sopra, valore grande: si
 * legge da lontano. Niente «prossimo passo» qui: c'è già nelle card della Cucina («Poi») e
 * nell'agenda del telefono; i conteggi sono nei titoli dei gruppi e sulle barre del Programma.
 */
export function CookPlanner({
  menuId,
  menuName,
  date,
  servingTime,
  recipes,
  header,
}: {
  menuId: number;
  menuName: string;
  date: string | null;
  servingTime: string | null;
  recipes: CookRecipe[];
  /** Testata della pagina (9.5): la disegna qui per metterci accanto la scelta della vista */
  header: { back: ReactNode; thumb: ReactNode; meta: string };
}) {
  // Gli orari vanno formattati SOLO client-side (il server Vercel è in UTC):
  // finché non siamo idratati si rende solo lo stepper senza orari.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const now = useMinuteClock();

  const serve = useMemo(() => resolveServeAt(date, servingTime), [date, servingTime]);
  const hasTimeline = hydrated && !!serve?.hasTime;
  const serveAt = hasTimeline ? serve?.serveAt : undefined;

  // Orari salvati (dal DB o dopo una modifica, aggiornati in modo ottimistico)
  const [plans, setPlans] = useState<Record<number, Plan>>(() =>
    Object.fromEntries(recipes.map((r) => [r.id, { cookStartAt: r.cookStartAt, stepPins: r.stepPins ?? null, stepMins: r.stepMins ?? null }]))
  );
  const [saveError, setSaveError] = useState(false);

  const schedules = useMemo(() => {
    const map = new Map<number, RecipeSchedule>();
    if (!serve) return map;
    for (const r of recipes) map.set(r.id, scheduleFor({ ...r, ...plans[r.id] }, serve.serveAt));
    return map;
  }, [recipes, plans, serve]);

  const save = async (recipeId: number, patch: Partial<Plan>) => {
    const prev = plans[recipeId];
    setPlans((p) => ({ ...p, [recipeId]: { ...p[recipeId], ...patch } }));
    setSaveError(false);
    try {
      const res = await fetch(`/api/menus/${menuId}/schedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId, ...patch }),
      });
      if (!res.ok) throw new Error();
    } catch {
      // Revert dell'update ottimistico
      setPlans((p) => ({ ...p, [recipeId]: prev }));
      setSaveError(true);
    }
  };

  const recipeById = (id: number) => recipes.find((r) => r.id === id);
  const pinsOf = (id: number) => parseStepPins(plans[id]?.stepPins, recipeById(id)?.steps.length ?? 0);

  /** Sposta tutta la ricetta di `deltaMins` (barra trascinata, orari cambiati dalla finestra) */
  const shift = (recipeId: number, deltaMins: number) => {
    const sched = schedules.get(recipeId);
    const recipe = recipeById(recipeId);
    if (!sched || !recipe || deltaMins === 0) return;
    const next = shiftRecipe(sched, pinsOf(recipeId), deltaMins);
    void save(recipeId, {
      cookStartAt: next.cookStartAt.toISOString(),
      stepPins: serializeStepPins(next.pins, recipe.steps.length),
    });
  };

  /**
   * Ora fissa di un passo (null = toglila). La prima volta si salva anche l'inizio della ricetta
   * com'è adesso: da lì gli orari li decide l'admin e cambiare il servizio non li sposta più.
   */
  const pinPatch = (recipeId: number, stepIdx: number, at: Date | null): Partial<Plan> | null => {
    const recipe = recipeById(recipeId);
    const sched = schedules.get(recipeId);
    if (!recipe || !sched) return null;
    const pins = pinsOf(recipeId);
    if (at) pins.set(stepIdx, at);
    else pins.delete(stepIdx);
    return {
      cookStartAt: plans[recipeId]?.cookStartAt ?? sched.start.toISOString(),
      stepPins: serializeStepPins(pins, recipe.steps.length),
    };
  };
  /** Ora fissa e/o durata di un passo in una PATCH sola */
  const stepPatch = (recipeId: number, stepIdx: number, change: StepChange): Partial<Plan> | null => {
    const recipe = recipeById(recipeId);
    if (!recipe) return null;
    const patch: Partial<Plan> = {};
    if (change.at !== undefined) {
      const p = pinPatch(recipeId, stepIdx, change.at);
      if (!p) return null;
      Object.assign(patch, p);
    }
    if (change.mins !== undefined) {
      const mins = parseStepMins(plans[recipeId]?.stepMins, recipe.steps.length);
      if (change.mins === null) mins.delete(stepIdx);
      else mins.set(stepIdx, change.mins);
      patch.stepMins = serializeStepMins(mins, recipe.steps.length);
    }
    return Object.keys(patch).length > 0 ? patch : null;
  };
  const changeStep = (recipeId: number, stepIdx: number, change: StepChange) => {
    const patch = stepPatch(recipeId, stepIdx, change);
    if (patch) void save(recipeId, patch);
  };

  /** Orari che avrebbe la ricetta con quella modifica (anteprima dell'editor, niente salvataggio) */
  const previewStep = (recipeId: number, stepIdx: number, change: StepChange): RecipeSchedule | null => {
    const recipe = recipeById(recipeId);
    const patch = stepPatch(recipeId, stepIdx, change) ?? {};
    if (!recipe || !serve) return null;
    return scheduleFor({ ...recipe, ...plans[recipeId], ...patch }, serve.serveAt);
  };

  /** Tutto automatico: niente orari decisi a mano, la ricetta torna pronta per il servizio
   *  (le durate cambiate restano: non sono orari) */
  const resetAll = (recipeId: number) => void save(recipeId, { cookStartAt: null, stepPins: null });

  const changeStart = (recipeId: number, start: Date) => {
    const s = schedules.get(recipeId);
    if (s) shift(recipeId, Math.round((start.getTime() - s.start.getTime()) / 60_000));
  };

  // Ricette con le durate del menù al posto di quelle della ricetta: card, timer, «Sto cucinando»
  const cookRecipes = useMemo(
    () => recipes.map((r) => ({ ...r, steps: withStepMins(r.steps, plans[r.id]?.stepMins) })),
    [recipes, plans]
  );

  // ── Avanzamento: passi fatti (DB, gli stessi delle card), «cucinata», «Sto cucinando» ──
  const [cooked, setCooked] = useMenuCooked(menuId);
  const session = useCookingSession();
  const doneSets = useRecipesProgress(recipes.filter((r) => !r.quick).map((r) => ({ id: r.id, stepsCount: r.steps.length })));

  const progress = useMemo(() => {
    const out = new Map<number, LaneProgress>();
    for (const r of recipes) {
      const done = doneSets.get(r.id) ?? new Set<number>();
      const first = r.steps.findIndex((_, i) => !done.has(i));
      const inSession = session.hydrated && isCooking(session, r.id);
      out.set(r.id, {
        done: first === -1 ? r.steps.length : first,
        state: cookStateOf(r.quick ? 0 : done.size, cooked[r.id]?.cooked ?? false, !r.quick && inSession),
      });
    }
    return out;
  }, [recipes, doneSets, session, cooked]);

  const states = useMemo(() => new Map([...progress].map(([id, p]) => [id, p.state])), [progress]);
  const liveCount = [...progress.values()].filter((p) => p.state === "live").length;


  // testata: conto alla rovescia, e finché non si è iniziato nulla quando si inizia
  const untilServe = serveAt && now != null ? untilLabel(serveAt.getTime() - now)?.replace(/^tra /, "") ?? null : null;
  const firstStart = useMemo(() => {
    if (liveCount > 0 || now == null) return null;
    let min: Date | null = null;
    for (const r of recipes) {
      const s = schedules.get(r.id);
      if (!s || r.quick || s.leadMins <= 0 || progress.get(r.id)?.state === "cooked") continue;
      if (!min || s.start < min) min = s.start;
    }
    return min && min.getTime() > now ? min : null;
  }, [recipes, schedules, progress, liveCount, now]);

  // ── Vista ──
  const [chosen, setChosen] = useLocalStore<View | "">(`ricettario:cook-view:${menuId}`, "", parseView, undefined, "session");
  const anyInSession = session.hydrated && recipes.some((r) => isCooking(session, r.id));
  const defaultView: View = serveAt && now != null && !sameDay(new Date(now), serveAt) && !anyInSession ? "programma" : "cucina";
  const view: View = hasTimeline ? chosen || defaultView : "cucina";

  const [focusId, setFocusId] = useState<number | null>(null);
  const openCard = (recipeId: number) => {
    setChosen("cucina");
    setFocusId(recipeId);
  };
  const clearFocus = useCallback(() => setFocusId(null), []);

  // Scelta della vista: a destra del titolo; sul telefono (contenitore < 600px) non ci sta accanto
  // al titolo e va a tutta larghezza in cima alla riga di riepilogo
  const viewSwitch = (className: string) => (
    <Segmented<View>
      label="Vista della modalità cucina"
      value={view}
      onChange={setChosen}
      className={className}
      options={[
        { value: "programma", label: "Programma" },
        { value: "cucina", label: "Cucina" },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-(--gap)">
      <PageHeader
        back={header.back}
        thumb={header.thumb}
        title="Modalità cucina"
        meta={hasTimeline && serveAt ? menuName : header.meta}
        aside={hasTimeline && serveAt ? viewSwitch("@max-[599px]:hidden") : undefined}
      />
      {hasTimeline && serveAt ? (
        <>
          {viewSwitch("w-full @min-[600px]:hidden")}
          {/* 13.12 · fila delle informazioni del menù: blocchi separati da filetti, niente scheda */}
          <dl className="flex items-stretch">
            <InfoBlock
              label={
                <>
                  <AlarmClock className="size-3.5 text-giallo-ink" aria-hidden /> Servizio
                </>
              }
              value={formatClock(serveAt)}
              sub={formatDayShort(serveAt)}
            />
            {untilServe && <InfoBlock label="Mancano" value={untilServe} sub="al servizio" />}
            {firstStart ? (
              <InfoBlock label="Si inizia" value={formatClock(firstStart)} sub={formatDayShort(firstStart)} />
            ) : (
              liveCount > 0 && <InfoBlock label="In corso" value={String(liveCount)} sub={liveCount === 1 ? "ricetta" : "ricette"} />
            )}
          </dl>
        </>
      ) : (
        hydrated &&
        recipes.length > 0 && (
          <Banner
            action={
              <Link
                href={`/admin/menu/${menuId}/modifica`}
                className="inline-flex h-(--h-sm) items-center rounded-[0.625rem] border border-blu-200 bg-white px-[0.8em] text-[0.875rem] font-semibold text-blu-950 hover:bg-blu-100"
              >
                Modifica menù
              </Link>
            }
          >
            <span className="flex items-center gap-2">
              <CalendarClock className="size-4 shrink-0" aria-hidden />
              Imposta data e ora di servizio del menù per pianificare le ricette sulla timeline.
            </span>
          </Banner>
        )
      )}

      {saveError && (
        <p role="alert" className="rounded-ctl border border-rosa-200 bg-rosa-50 px-3 py-2 text-[0.875rem] font-semibold text-rosa">
          Non sono riuscito a salvare l&apos;orario: riprova.
        </p>
      )}

      {view === "programma" && serveAt && (
        <CookTimeline
          recipes={cookRecipes}
          schedules={schedules}
          serveAt={serveAt}
          progress={progress}
          onShift={shift}
          onChangeStep={changeStep}
          onResetAll={resetAll}
          previewStep={previewStep}
          onOpenCard={openCard}
        />
      )}

      {view === "cucina" && (
        <MenuCookMode
          menuId={menuId}
          menuName={menuName}
          recipes={cookRecipes}
          schedules={hasTimeline ? schedules : undefined}
          serveAt={serveAt}
          now={now}
          cooked={cooked}
          onCookedChange={setCooked}
          onStartChange={changeStart}
          onStartReset={resetAll}
          onChangeStep={hasTimeline ? changeStep : undefined}
          previewStep={hasTimeline ? previewStep : undefined}
          focusId={focusId}
          onFocused={clearFocus}
          states={states}
        />
      )}
    </div>
  );
}
