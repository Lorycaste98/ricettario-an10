"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LayoutGroup, MotionConfig, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronDown, ChevronLeft, ChevronUp, PartyPopper, Pin, RotateCcw, X } from "lucide-react";
import { clsx } from "clsx";
import { formatMinutes, toStepKind } from "@/lib/types";
import {
  formatQty,
  resolveLinkQty,
  splitIngredientIds,
  type StepIngredientLink,
} from "@/lib/step-ingredients";
import { formatDaySpan, formatDayTime, formatSpan, formatWhen, readyStatus, type RecipeSchedule, type TimelineSegment } from "@/lib/cook-timeline";
import { useLocalStore } from "@/lib/local-store";
import { useRecipeProgress } from "@/lib/recipe-progress";
import { addRecipe, finishRecipe, isCooking, isTimerStep, removeRecipe, useCookingSession } from "@/lib/cooking-session";
import { StartTimeEditor } from "@/components/menu/StartTimeEditor";
import { StepEditor, StepTimeChip } from "@/components/menu/StepEditor";
import type { StepChange } from "@/components/menu/CookPlanner";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { CurrentStep, StepNeeds } from "@/components/cooking/CurrentStep";
import { StepTimer } from "@/components/cooking/StepTimer";
import { An10Logo } from "@/components/brand/An10Logo";
import { PotIcon } from "@/components/icons";
import { Button, IconButton } from "@/components/ds/Button";
import { StepProgress } from "@/components/ds/Progress";
import { StepKindTag } from "@/components/ds/Tag";
import { displayUnit } from "@/lib/units";

/*
 * Vista **Cucina** della modalità cucina (strada C, 15/12/2026, prototipo
 * `docs/design/schermate/9-cucina-c.html`): una card per ricetta, in **tre gruppi** e, dentro
 * ogni gruppo, **in ordine di inizio** (`byStart`). Dentro un gruppo le card sono dello stesso
 * tipo, quindi stanno alte uguali senza buchi.
 * - **In corso** (passi fatti o «Inizia» premuto), 2 per riga: card grande con passo corrente 8.7, «Ti
 *   servono», timer, «Fatto», i 2 passi dopo («Poi», con ora e puntina se l'ora è fissa) e
 *   «Tutti i passi» in sola lettura; in fondo «Segna cucinata».
 * - **Da iniziare**, fino a 3 per riga: card piccola con stato rispetto al servizio, primo passo, chip «inizia alle»
 *   (finestra degli orari) e «Inizia».
 * - **Cucinate e veloci**: una scheda con una riga per ricetta.
 * L'orario di un passo (passo corrente e «Poi») apre lo stesso editor del Programma (`StepEditor`:
 * ora fissa e durata in questo menù), per cambiare al volo quando i tempi cambiano davvero.
 * Cambiando gruppo per un'azione fatta qui («Inizia», primo «Fatto», «Segna cucinata»…) la card
 * **scivola** al suo nuovo posto (`motion`, `layoutId`, solo posizione: la misura cambia di colpo,
 * niente testo deformato) e si accende per un attimo; i cambi che arrivano da fuori (passi
 * caricati dal server, «Sto cucinando») sono istantanei: nessuno li sta guardando succedere.
 */

// Card bianca come le altre schede. `min-w-0`: senza, la traccia della griglia si allarga alla
// min-content della card (parole lunghe nel testo dello step) e la card esce dallo schermo.
const cookCardCls =
  "flex min-w-0 scroll-mt-24 flex-col gap-3 rounded-card border border-blu-150 bg-white p-[1em] transition-shadow duration-300";
/** Riga della scheda «Cucinate e veloci» (il filetto sotto lo mette il contenitore animato) */
const rowCls = "flex min-w-0 scroll-mt-24 items-center gap-3 px-[1em] py-2.5 transition-colors duration-700";
/** Durata dello spostamento di una card fra i gruppi e dell'accensione all'arrivo */
const MOVE_S = 0.35;
const FLASH_MS = 1400;
const labelCls = "text-[0.6875rem] font-bold tracking-[0.06em] text-grigio uppercase";

interface Step {
  id: number;
  text: string;
  mins: number | null;
  kind: string;
  order: number;
  /**
   * Ingredienti necessari al passo (id di `Recipe.ingredients` + quantità usata in
   * questo passo, già scalata sulle porzioni del menù); assente = nessun legame
   */
  stepIngredients?: StepIngredientLink[];
}

/** Ingrediente della ricetta con le quantità già scalate sulle porzioni del menù. */
export interface CookIngredient {
  id: number;
  name: string;
  qty: number | null;
  unit: string | null;
  optional: boolean;
}

interface Recipe {
  id: number;
  name: string;
  photo: string | null;
  cookCount: number;
  quick?: boolean;
  categories?: { name: string; color: string }[];
  tags?: string[];
  /** porzioni del menù ÷ porzioni della ricetta (le quantità mostrate qui sono già scalate) */
  scaleFactor?: number;
  ingredients?: CookIngredient[];
  steps: Step[];
}

/**
 * "500 g" (già scalata) e nome, separati: in cucina si legge prima il numero.
 * `qty` è quella del passo quando indicata, altrimenti quella piena dell'ingrediente
 * (o «il resto» se sono altri passi a ripartirla) — vedi `resolveLinkQty`.
 */
function ingredientParts(ing: CookIngredient, qty: number | null, split: boolean): { amount: string; name: string } {
  const resolved = resolveLinkQty(qty, ing.qty, split);
  const amount =
    resolved != null
      ? [formatQty(resolved), displayUnit(ing.unit)].filter(Boolean).join(" ")
      : ing.qty != null
      ? "il resto"
      : displayUnit(ing.unit) ?? "";
  return { amount, name: ing.name };
}

// ─── «Cucinata» (per menù, nel dispositivo) ──────────────────────────────────

/**
 * Qui resta solo «cucinata». I **passi fatti** sono quelli di `useRecipeProgress`, gli stessi
 * della pagina ricetta e del pannello «Sto cucinando». Un vecchio `stepIdx` salvato si ignora.
 * La stessa chiave la legge la scheda del prossimo servizio (`NextMenuCard`).
 */
interface Progress {
  cooked: boolean;
}
const EMPTY_PROGRESS: Record<number, Progress> = {};

function parseProgress(raw: string): Record<number, Progress> {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) return {};
  return parsed as Record<number, Progress>;
}

/** Ricette segnate «cucinate» in questo menù (dispositivo) */
export function useMenuCooked(menuId: number): [Record<number, Progress>, (recipeId: number, cooked: boolean) => void] {
  const [progress, setProgress] = useLocalStore<Record<number, Progress>>(`ricettario:cook-mode:${menuId}`, EMPTY_PROGRESS, parseProgress);
  const set = (recipeId: number, cooked: boolean) => setProgress({ ...progress, [recipeId]: { cooked } });
  return [progress, set];
}

export type CookState = "todo" | "live" | "cooked";

/** Stato di una ricetta in cucina: cucinata · in corso (passi fatti o in «Sto cucinando») · da iniziare */
export function cookStateOf(doneCount: number, cooked: boolean, inSession: boolean): CookState {
  if (cooked) return "cooked";
  return inSession || doneCount > 0 ? "live" : "todo";
}

/** Ordine fisso delle card: per inizio programmato; veloci e ricette senza orari in fondo */
export function byStart<T extends { id: number; quick?: boolean }>(recipes: T[], schedules?: Map<number, RecipeSchedule>): T[] {
  const at = (r: T) => (r.quick ? Infinity : schedules?.get(r.id)?.start.getTime() ?? Infinity);
  return recipes
    .map((r, i) => ({ r, i }))
    .sort((a, b) => at(a.r) - at(b.r) || Number(!!a.r.quick) - Number(!!b.r.quick) || a.i - b.i)
    .map((x) => x.r);
}

// ─── Vista ───────────────────────────────────────────────────────────────────

export function MenuCookMode({
  menuId,
  menuName,
  recipes,
  schedules,
  serveAt,
  now,
  cooked,
  onCookedChange,
  onStartChange,
  onStartReset,
  focusId,
  onFocused,
  states,
  onChangeStep,
  previewStep,
}: {
  menuId: number;
  menuName: string;
  recipes: Recipe[];
  /** Stato di ogni ricetta (dal CookPlanner, stessa fonte delle card): decide il gruppo */
  states: Map<number, CookState>;
  /** Ora fissa e/o durata di un passo (editor del passo), e la sua anteprima */
  onChangeStep?: (recipeId: number, stepIdx: number, change: StepChange) => void;
  previewStep?: (recipeId: number, stepIdx: number, change: StepChange) => RecipeSchedule | null;
  /** Orari di ogni ricetta (dal CookPlanner); assenti = menù senza data e ora di servizio */
  schedules?: Map<number, RecipeSchedule>;
  serveAt?: Date;
  now: number | null;
  cooked: Record<number, Progress>;
  onCookedChange: (recipeId: number, cooked: boolean) => void;
  onStartChange?: (recipeId: number, start: Date) => void;
  onStartReset?: (recipeId: number) => void;
  /** Card da portare in vista (da «Apri in Cucina» del Programma) */
  focusId?: number | null;
  onFocused?: () => void;
}) {
  // Spostamento animato solo dopo un'azione fatta qui (`armed`); `flash` = card appena spostata
  const [armed, setArmed] = useState(false);
  const [flash, setFlash] = useState<{ id: number; to: CookState } | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(flashTimer.current), []);
  const moved = (id: number, to: CookState) => {
    setArmed(true);
    setFlash({ id, to });
    clearTimeout(flashTimer.current);
    // appena iniziata sale fra le «In corso»: la si porta in vista, ci si lavora adesso.
    // Cucinata scende in fondo: la pagina resta dove si sta lavorando
    if (to === "live") {
      setTimeout(
        () => document.getElementById(`cucina-ricetta-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
        MOVE_S * 1000 + 50
      );
    }
    flashTimer.current = setTimeout(() => {
      setArmed(false);
      setFlash(null);
    }, FLASH_MS);
  };

  if (recipes.length === 0) {
    return <p className="text-[0.9375rem] text-grigio">Questo menù non ha ancora ricette.</p>;
  }

  const card = (recipe: Recipe) =>
    recipe.quick ? (
      <QuickRecipeCookCard
        key={recipe.id}
        recipe={recipe}
        cooked={cooked[recipe.id]?.cooked ?? false}
        onCookedChange={(c) => onCookedChange(recipe.id, c)}
        flash={flash?.id === recipe.id}
      />
    ) : (
      <RecipeCookCard
        key={recipe.id}
        recipe={recipe}
        menu={{ id: menuId, name: menuName }}
        cooked={cooked[recipe.id]?.cooked ?? false}
        onCookedChange={(c) => onCookedChange(recipe.id, c)}
        schedule={schedules?.get(recipe.id)}
        serveAt={serveAt}
        now={now}
        onStartChange={onStartChange && ((s) => onStartChange(recipe.id, s))}
        onStartReset={onStartReset && (() => onStartReset(recipe.id))}
        focused={focusId === recipe.id}
        onFocused={onFocused}
        onChangeStep={onChangeStep && ((i, c) => onChangeStep(recipe.id, i, c))}
        previewStep={previewStep && ((i, c) => previewStep(recipe.id, i, c))}
        flash={flash?.id === recipe.id ? flash.to : null}
        onMoved={(to) => moved(recipe.id, to)}
      />
    );

  // Ogni card ha un'identità propria (`layoutId`): cambiando gruppo scivola al nuovo posto.
  // Solo la posizione: la card piccola diventa grande di colpo, senza testo stirato
  const slot = (recipe: Recipe, row = false) => (
    <motion.div
      key={recipe.id}
      layout="position"
      layoutId={`cucina-${recipe.id}`}
      className={row ? "min-w-0 border-b border-blu-100 last:border-0" : "grid min-w-0"}
    >
      {card(recipe)}
    </motion.div>
  );

  const ordered = byStart(recipes, schedules);
  const live = ordered.filter((r) => !r.quick && states.get(r.id) === "live");
  const todo = ordered.filter((r) => !r.quick && (states.get(r.id) ?? "todo") === "todo");
  // cucinate prima, poi le veloci (anche quelle non ancora segnate: non hanno passi da seguire)
  const done = [...ordered.filter((r) => !r.quick && states.get(r.id) === "cooked"), ...ordered.filter((r) => r.quick)];

  return (
    // con «Riduci movimento» niente spostamenti: resta l'accensione
    <MotionConfig reducedMotion="user" transition={armed ? { duration: MOVE_S, ease: [0.2, 0, 0, 1] } : { duration: 0 }}>
    <LayoutGroup>
    <div className="flex flex-col gap-(--gap)">
      {live.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupTitle count={live.length}>In corso</GroupTitle>
          <div className="grid gap-(--gap) @min-[760px]:grid-cols-2">{live.map((r) => slot(r))}</div>
        </section>
      )}
      {todo.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupTitle count={todo.length}>
            Da iniziare
          </GroupTitle>
          <div className="grid gap-(--gap) @min-[600px]:grid-cols-2 @min-[900px]:grid-cols-3">{todo.map((r) => slot(r))}</div>
        </section>
      )}
      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupTitle count={done.length}>Cucinate e veloci</GroupTitle>
          <div className="overflow-hidden rounded-card border border-blu-150 bg-white">{done.map((r) => slot(r, true))}</div>
        </section>
      )}
    </div>
    </LayoutGroup>
    </MotionConfig>
  );
}

/** Titolo di un gruppo di card: «IN CORSO (2)» */
function GroupTitle({ children, count, note }: { children: ReactNode; count: number; note?: string }) {
  return (
    <h2 className="flex items-center gap-2 text-[0.75rem] font-bold tracking-[0.06em] text-grigio uppercase">
      {children}
      <span className="tabular rounded-full bg-blu-120 px-[0.55em] py-px text-[0.6875rem] tracking-normal text-blu-800">{count}</span>
      {note && <span className="font-semibold tracking-normal normal-case">· {note}</span>}
    </h2>
  );
}

/** Miniatura della card: foto o logo AN10 su azzurro (come le card senza foto) */
function Thumb({ photo, small = false }: { photo: string | null; small?: boolean }) {
  return (
    <span
      className={clsx(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-ctl bg-blu-100 text-blu-600",
        small ? "size-9" : "size-11"
      )}
    >
      {photo ? <Image src={photo} alt="" fill className="object-cover" sizes="44px" /> : <An10Logo variant="simbolo" title="" className="w-1/2" />}
    </span>
  );
}

/** Pallino a sinistra delle card a una riga: ✓ verde = cucinata, tratteggiato = da fare */
function DoneDot({ done }: { done: boolean }) {
  return done ? (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-verde-50 text-verde">
      <Check className="size-4" strokeWidth={2.6} aria-hidden />
    </span>
  ) : (
    <span className="size-7 shrink-0 rounded-full border-[1.5px] border-dashed border-blu-250" aria-hidden />
  );
}

/** Registra / annulla la cottura (POST/DELETE /api/recipes/[id]/cook) */
function useCookLog(recipeId: number) {
  const [loading, setLoading] = useState(false);
  const call = async (method: "POST" | "DELETE") => {
    setLoading(true);
    const res = await fetch(`/api/recipes/${recipeId}/cook`, { method });
    setLoading(false);
    return res.ok;
  };
  return { loading, setLoading, call };
}

// Ricetta "veloce": nessuna procedura, quindi una riga con «Segna cucinata».
function QuickRecipeCookCard({
  recipe,
  cooked,
  onCookedChange,
  flash,
}: {
  recipe: Recipe;
  cooked: boolean;
  onCookedChange: (cooked: boolean) => void;
  flash: boolean;
}) {
  const log = useCookLog(recipe.id);
  return (
    <div className={clsx(rowCls, flash && cooked && "bg-verde-50")}>
      <DoneDot done={cooked} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{recipe.name}</p>
        <p className="text-(length:--fs-meta) text-grigio">{cooked ? "Cucinata · veloce" : "Veloce"}</p>
      </div>
      {cooked ? (
        <Button size="sm" variant="ghost" onClick={async () => (await log.call("DELETE")) && onCookedChange(false)} loading={log.loading}>
          Annulla
        </Button>
      ) : (
        <Button size="sm" variant="secondary" icon={<PotIcon />} onClick={async () => (await log.call("POST")) && onCookedChange(true)} loading={log.loading}>
          Segna cucinata
        </Button>
      )}
    </div>
  );
}

/** 13.14 (in corso) e 13.15 (da iniziare) · card di una ricetta nella vista Cucina */
function RecipeCookCard({
  recipe,
  menu,
  cooked,
  onCookedChange,
  schedule,
  serveAt,
  now,
  onStartChange,
  onStartReset,
  focused,
  onFocused,
  onChangeStep,
  previewStep,
  flash,
  onMoved,
}: {
  recipe: Recipe;
  menu: { id: number; name: string };
  cooked: boolean;
  onCookedChange: (cooked: boolean) => void;
  schedule?: RecipeSchedule;
  serveAt?: Date;
  now: number | null;
  onStartChange?: (start: Date) => void;
  onStartReset?: () => void;
  focused: boolean;
  onFocused?: () => void;
  onChangeStep?: (stepIdx: number, change: StepChange) => void;
  previewStep?: (stepIdx: number, change: StepChange) => RecipeSchedule | null;
  /** Appena spostata in questo gruppo da un'azione fatta qui: si accende per un attimo */
  flash: CookState | null;
  /** Avvisa la vista che la card sta per cambiare gruppo (animazione) */
  onMoved: (to: CookState) => void;
}) {
  const log = useCookLog(recipe.id);
  const [allSteps, setAllSteps] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // Passo aperto nell'editor (ora fissa e durata)
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const { steps } = recipe;
  const total = steps.length;
  // Passi fatti: gli stessi della pagina ricetta e del pannello «Sto cucinando»
  const [done, setDone] = useRecipeProgress(recipe.id, total);
  const session = useCookingSession();
  const inSession = session.hydrated && isCooking(session, recipe.id);
  const state = cookStateOf(done.size, cooked, inSession);
  const firstTodo = steps.findIndex((_, i) => !done.has(i));
  const stepIdx = firstTodo === -1 ? total : firstTodo;
  const atCompletion = stepIdx >= total;
  const step = atCompletion ? null : steps[stepIdx];
  const lastDone = [...done].filter((i) => i < total).sort((a, b) => b - a)[0];
  const ref = serveAt ?? schedule?.start;
  const status = schedule && serveAt ? readyStatus(schedule, serveAt) : null;

  // «Apri in Cucina» dal Programma: la card scorre in vista e si accende per un momento
  useEffect(() => {
    if (!focused) return;
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const t = setTimeout(() => onFocused?.(), 1600);
    return () => clearTimeout(t);
  }, [focused, onFocused]);

  /** «Inizia»: la ricetta entra in «Sto cucinando» sotto il menù, con le porzioni del menù */
  const startCooking = () => {
    if (inSession) return;
    if (state === "todo") onMoved("live");
    const factor = recipe.scaleFactor ?? 1;
    addRecipe(
      {
        recipeId: recipe.id,
        name: recipe.name,
        photo: recipe.photo,
        categories: recipe.categories,
        tags: recipe.tags,
        menu,
        steps: steps.map((s) => ({ text: s.text, mins: s.mins, kind: toStepKind(s.kind) })),
      },
      Math.abs(factor - 1) > 1e-9 ? { factor, anchorId: null } : null
    );
  };

  const goBack = () => {
    if (lastDone === undefined) return;
    const next = new Set(done);
    next.delete(lastDone);
    setDone(next);
  };
  const goNext = () => {
    if (atCompletion) return;
    setDone(new Set(done).add(stepIdx));
    // il primo passo fatto la fa entrare in «Sto cucinando», come sulla pagina ricetta
    startCooking();
  };
  const restart = () => {
    // ricominciare una cucinata la riporta fra quelle da iniziare
    if (state === "cooked") onMoved("todo");
    setDone(new Set());
    onCookedChange(false);
  };

  // «Togli» = smettere di cucinarla (come nel pannello «Sto cucinando»): esce dalla fila, i passi
  // fatti si azzerano e la card torna fra le «Da iniziare». Prima si poteva solo dalla fila in cima,
  // che in questa pagina non c'è. Con un timer attivo si chiede conferma.
  const removeNow = () => {
    onMoved("todo");
    setDone(new Set());
    removeRecipe(recipe.id);
  };
  const hasActiveTimers = session.timers.some((t) => t.recipeId === recipe.id && t.status !== "done");
  const removeCooking = () => (hasActiveTimers ? setConfirmRemove(true) : removeNow());

  // «Segna cucinata»: registra la cottura e, se era in «Sto cucinando», la toglie (finita)
  const markCooked = async () => {
    log.setLoading(true);
    const ok = inSession ? await finishRecipe(recipe.id, true) : (await fetch(`/api/recipes/${recipe.id}/cook`, { method: "POST" })).ok;
    log.setLoading(false);
    if (ok) {
      onMoved("cooked");
      onCookedChange(true);
      // cucinata: i passi si azzerano per la prossima volta (come sulla pagina ricetta)
      setDone(new Set());
    }
  };
  const undoCooked = async () => {
    if (!(await log.call("DELETE"))) return;
    onMoved(done.size > 0 || inSession ? "live" : "todo");
    onCookedChange(false);
  };

  // Chip degli orari (finestra «Orari della ricetta»): giallo = tempo
  const timeChip = (label: ReactNode) =>
    schedule && onStartChange && onStartReset ? (
      <StartTimeEditor
        recipeName={recipe.name}
        start={schedule.start}
        isCustom={schedule.isCustom}
        leadMins={(schedule.end.getTime() - schedule.start.getTime()) / 60_000}
        serveAt={serveAt}
        onChange={onStartChange}
        onReset={onStartReset}
        variant="card"
        label={label}
        className="shrink-0"
      />
    ) : null;

  const cls = clsx(cookCardCls, (focused || flash) && "shadow-[0_0_0_3px_var(--color-blu-600)]");

  // Editor del passo (stesso del Programma), in una finestra
  const editSeg = editIdx != null ? schedule?.segments[editIdx] : undefined;
  const canEdit = !!(schedule && serveAt && onChangeStep && previewStep);
  const openEdit = canEdit ? (i: number) => setEditIdx(i) : undefined;
  const editor =
    editSeg && serveAt && onChangeStep && previewStep && editIdx != null ? (
      <Modal open onClose={() => setEditIdx(null)} title={`Passo ${editIdx + 1} · ${recipe.name}`} size="sm">
        <StepEditor
          seg={editSeg}
          idx={editIdx}
          serveAt={serveAt}
          onChange={(c) => onChangeStep(editIdx, c)}
          preview={(c) => previewStep(editIdx, c)}
          onClose={() => setEditIdx(null)}
        />
      </Modal>
    ) : null;
  const nameLink = (
    <Link href={`/ricette/${recipe.id}`} className="block truncate font-bold hover:text-blu-700">
      {recipe.name}
    </Link>
  );

  // ── Cucinata: una riga ──
  if (state === "cooked") {
    return (
      <div ref={cardRef} id={`cucina-ricetta-${recipe.id}`} className={clsx(rowCls, focused ? "bg-blu-100" : flash && "bg-verde-50")}>
        <DoneDot done />
        <div className="min-w-0 flex-1">
          {nameLink}
          <p className="tabular text-(length:--fs-meta) text-grigio">
            Cucinata{schedule && ref ? ` · pronta ${formatWhen(schedule.end, ref)}` : ""}
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => void undoCooked()} loading={log.loading}>
          Annulla
        </Button>
        <IconButton size="row" label="Ricomincia" onClick={restart}>
          <RotateCcw />
        </IconButton>
      </div>
    );
  }

  // ── Da iniziare: card piccola ──
  if (state === "todo") {
    const first = steps[0];
    return (
      <div ref={cardRef} id={`cucina-ricetta-${recipe.id}`} className={cls}>
        <div className="flex items-center gap-3">
          <Thumb photo={recipe.photo} small />
          <div className="min-w-0 flex-1">
            {nameLink}
            <p className={clsx("text-(length:--fs-meta)", status?.late ? "font-semibold text-rosa" : "text-grigio")}>
              {status ? status.text : `${total} passi`}
            </p>
          </div>
        </div>
        {/* l'orario sotto il nome (è quello che si confronta scegliendo cosa iniziare), al posto
            della barra dei passi vuota: la card non si allunga */}
        {schedule && ref && <div className="flex">{timeChip(<>inizia {formatDayTime(schedule.start)}</>)}</div>}
        {first && (
          <div className="text-[0.875rem] leading-snug">
            <p className={labelCls}>Primo passo di {total}</p>
            <p className="mt-0.5 line-clamp-2">{first.text}</p>
            {first.mins ? <span className="mt-1.5 flex"><StepKindTag kind={toStepKind(first.kind)} duration={formatMinutes(first.mins)} /></span> : null}
          </div>
        )}
        <div className="mt-auto flex justify-end border-t border-blu-100 pt-2.5">
          <Button size="sm" variant="tonal" icon={<PotIcon />} onClick={startCooking}>
            Inizia
          </Button>
        </div>
      </div>
    );
  }

  // ── In corso: card grande ──
  // Ingredienti del passo corrente: si guarda la lista sotto mano, quindi la card dice quali
  // servono adesso (quantità già scalate sulle porzioni del menù)
  const splitIds = splitIngredientIds(steps);
  const needs = (step?.stepIngredients ?? [])
    .map((link) => {
      const ing = recipe.ingredients?.find((i) => i.id === link.ingredientId);
      if (!ing) return null;
      const { amount, name } = ingredientParts(ing, link.qty, splitIds.has(ing.id));
      return { key: ing.id, amount, name, optional: ing.optional };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const seg = schedule && step ? schedule.segments[stepIdx] : undefined;
  const nextIdx = [stepIdx + 1, stepIdx + 2].filter((i) => i < total);

  return (
    <div ref={cardRef} id={`cucina-ricetta-${recipe.id}`} className={cls}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-[1_1_14rem] items-center gap-3">
          <Thumb photo={recipe.photo} />
          <div className="min-w-0 flex-1">
            {nameLink}
            <p className={clsx("tabular text-(length:--fs-meta)", status?.late ? "font-semibold text-rosa" : "text-grigio")}>
              {atCompletion ? "Procedura completata" : `Passo ${stepIdx + 1} di ${total}`}
              {status && ` · ${status.text}`}
            </p>
          </div>
        </div>
        {schedule && ref && timeChip(formatDaySpan(schedule.start, schedule.end))}
      </div>

      {total > 0 && <StepProgress total={total} done={done.size} current={atCompletion ? undefined : stepIdx} />}

      {step ? (
        <CurrentStep
          size="sm"
          n={stepIdx + 1}
          kind={toStepKind(step.kind)}
          mins={step.mins}
          text={step.text}
          tags={seg && ref && <StepWhen seg={seg} refDate={ref} now={now} onClick={openEdit && (() => openEdit(stepIdx))} />}
          needs={needs.length > 0 ? <StepNeeds items={needs} /> : undefined}
          // Indietro e «Fatto» in alto a destra: la riga sotto è tutta del timer, che partendo
          // si allarga (conto alla rovescia, pausa, +1, annulla) senza spingere via i bottoni
          aside={
            <>
              <IconButton size="row" label="Indietro di un passo" onClick={goBack} disabled={lastDone === undefined}>
                <ChevronLeft />
              </IconButton>
              <Button size="sm" icon={<Check />} onClick={goNext}>
                Fatto
              </Button>
            </>
          }
          actions={
            isTimerStep(step) && step.mins ? (
              <StepTimer recipeId={recipe.id} stepIndex={stepIdx} mins={step.mins} ensureRecipe={startCooking} size="md" className="w-full" />
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-blu-150 bg-blu-50 p-[0.875em]">
          <PartyPopper className="size-6 shrink-0 text-blu-700" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-bold">Tutti i passi fatti</p>
          </div>
          <Button size="sm" variant="ghost" icon={<ChevronLeft />} onClick={goBack}>
            Indietro
          </Button>
          <Button icon={<PotIcon />} onClick={() => void markCooked()} loading={log.loading}>
            Segna cucinata
          </Button>
        </div>
      )}

      {/* «Poi»: i 2 passi dopo; «Tutti i passi» li mostra tutti, in sola lettura */}
      {total > 1 && (
        <div>
          <p className={labelCls}>{allSteps ? "Tutti i passi" : "Poi"}</p>
          <ol>
            {(allSteps ? steps.map((_, i) => i) : nextIdx).map((i) => (
              <StepLine
                key={i}
                step={steps[i]}
                seg={schedule?.segments[i]}
                refDate={ref}
                state={done.has(i) ? "done" : i === stepIdx ? "current" : "todo"}
                onEdit={openEdit && (() => openEdit(i))}
              />
            ))}
            {!allSteps && nextIdx.length === 0 && <li className="py-1.5 text-[0.875rem] text-grigio">È l&apos;ultimo passo.</li>}
          </ol>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-blu-100 pt-2.5">
        {total > 1 && (
          <Button size="sm" variant="ghost" icon={allSteps ? <ChevronUp /> : <ChevronDown />} onClick={() => setAllSteps((o) => !o)} aria-expanded={allSteps}>
            {allSteps ? "Meno" : "Tutti i passi"}
          </Button>
        )}
        {/* Togli (o Ricomincia) e Segna cucinata stanno insieme: se non c'è posto vanno a capo
            entrambi, affiancati a destra */}
        <span className="ml-auto flex items-center gap-2">
          {inSession ? (
            <Button size="sm" variant="ghost" icon={<X />} onClick={removeCooking}>
              Togli
            </Button>
          ) : (
            <IconButton size="row" label="Ricomincia" onClick={restart}>
              <RotateCcw />
            </IconButton>
          )}
          {step && (
            <Button size="sm" variant="secondary" icon={<PotIcon />} onClick={() => void markCooked()} loading={log.loading}>
              Segna cucinata
            </Button>
          )}
        </span>
      </div>
      {editor}
      <ConfirmModal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          removeNow();
        }}
        title="Togliere la ricetta?"
        message={`«${recipe.name}» ha dei timer attivi: togliendola da «Sto cucinando» verranno annullati e i passi fatti si azzerano.`}
        confirmLabel="Togli"
      />
    </div>
  );
}

/**
 * «adesso · fino alle 15:18» sul passo corrente: tocco = editor del passo (ora fissa e durata),
 * per cambiarla al volo quando il passo va più lungo. Pieno `blu-800` se l'ora è fissa.
 */
function StepWhen({ seg, refDate, now, onClick }: { seg: TimelineSegment; refDate: Date; now: number | null; onClick?: () => void }) {
  // «adesso → 21:33» o «ven 18 dic · 21:30 → 21:33»: il giorno della fine solo se cambia
  const started = now != null && seg.startsAt.getTime() <= now;
  const text =
    seg.mins > 0
      ? started
        ? `adesso → ${formatSpan(seg.startsAt, seg.endsAt, refDate).split(" → ")[1]}`
        : formatSpan(seg.startsAt, seg.endsAt, refDate)
      : started
      ? "adesso"
      : `alle ${formatWhen(seg.startsAt, refDate)}`;
  if (!onClick) return <span className="tabular text-(length:--fs-meta) font-semibold text-grigio">{text}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Ora e durata di questo passo"
      className={clsx(
        "hit-44 tabular inline-flex min-h-[1.75rem] items-center gap-1 rounded-full border px-2.5 text-(length:--fs-meta) font-semibold transition-colors",
        seg.pinned ? "border-blu-800 bg-blu-800 text-white hover:bg-blu-950" : "border-blu-200 bg-white text-blu-950 hover:bg-blu-100"
      )}
    >
      {text}
      <Pin className={clsx("size-3 shrink-0", seg.pinned ? "text-white" : "text-blu-600")} aria-hidden />
    </button>
  );
}

/** Riga di un passo sotto il passo corrente: ora (puntina se fissa), testo su una riga, durata */
function StepLine({
  step,
  seg,
  refDate,
  state,
  onEdit,
}: {
  step: Step;
  seg?: RecipeSchedule["segments"][number];
  refDate?: Date;
  state: "done" | "current" | "todo";
  /** Tocco sull'orario = editor del passo (i passi già fatti no) */
  onEdit?: () => void;
}) {
  return (
    <li>
      {seg && seg.pauseBefore > 0 && (
        <div className="flex items-center gap-2 py-1 pl-[5rem] text-xs text-grigio">
          <span className="flex-1 border-t-[1.5px] border-dashed border-blu-250" />
          pausa {formatMinutes(Math.round(seg.pauseBefore))}
          <span className="flex-1 border-t-[1.5px] border-dashed border-blu-250" />
        </div>
      )}
      <div
        className={clsx(
          "grid items-center gap-2 border-b border-blu-100 py-1.5 text-[0.875rem] last:border-0",
          seg ? "grid-cols-[4.5rem_1fr_auto]" : "grid-cols-[1fr_auto]",
          state === "current" && "-mx-2 rounded-ctl border-transparent bg-arancio-50 px-2"
        )}
      >
        {seg && refDate && <StepTimeChip seg={seg} refDate={refDate} onClick={() => onEdit?.()} disabled={!onEdit || state === "done"} />}
        <span className={clsx("min-w-0 truncate", state === "done" && "text-grigio")}>
          {state === "done" && <Check className="mr-1 inline size-3.5 align-[-2px] text-verde" aria-hidden />}
          {step.text}
        </span>
        {step.mins ? (
          <span className="tabular text-xs font-semibold whitespace-nowrap text-grigio">{formatMinutes(step.mins)}</span>
        ) : (
          <span />
        )}
      </div>
    </li>
  );
}

