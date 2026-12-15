// Matematica della timeline "modalità cucina": data l'ora di servizio del menù, un eventuale
// spostamento a mano della ricetta intera (MenuRecipe.cookStartAt) e le ore fissate sui singoli
// passi (MenuRecipe.stepPins), calcola inizio/fine di ogni ricetta e l'orario di ogni passo.
// Le durate dei passi possono essere cambiate **per il menù** (MenuRecipe.stepMins: la ricetta
// salvata non cambia; es. una teglia più grande cuoce di più): valgono al posto di `Step.mins`.
// Client-safe, riusa lib/cook-schedule.ts.
//
// Regola (15/12/2026, «il più tardi possibile»):
//  - ogni ricetta deve essere pronta a un'ora: il servizio, o quella dove l'ha spostata la mano
//    (cookStartAt + durata: si trascina la barra intera o si cambia «inizia alle»);
//  - i passi senza ora fissa si mettono il più tardi possibile, ognuno attaccato a quello dopo;
//  - un passo con l'ora fissa resta lì: quelli prima si spostano con lui (devono venire prima),
//    quelli dopo restano dove sono e in mezzo c'è una PAUSA (= «mi porto avanti»);
//  - un'attesa senza ora fissa resta attaccata al passo prima (la lievitazione parte quando
//    finisci l'impasto, il riposo quando togli dal forno);
//  - se un passo fisso finisce dopo l'inizio di quello che segue, i successivi slittano e la
//    ricetta è pronta dopo il servizio (avviso). Due ore fisse incompatibili = `conflict`.
// Senza ore fisse il risultato è identico a prima (catena all'indietro dal servizio o in avanti
// da cookStartAt): i menù già pianificati non cambiano.

import { totalLeadMinutes } from "@/lib/cook-schedule";
import { formatMinutes, toStepKind, type StepKind } from "@/lib/types";

export interface TimelineStep {
  id: number;
  text: string;
  mins: number | null;
  kind: string;
  order: number;
}

export interface TimelineRecipe {
  id: number;
  name: string;
  photo: string | null;
  prep: number | null;
  cook: number | null;
  /** Ricetta veloce (senza step): esclusa dal Gantt, mostrata come chip */
  quick: boolean;
  /** Ricetta spostata a mano tutta intera (ISO): inizio della catena dei passi. null = pronta per il servizio */
  cookStartAt: string | null;
  /** Ore fissate sui passi (forma in `parseStepPins`) */
  stepPins?: unknown;
  /** Durate dei passi cambiate per questo menù (forma in `parseStepMins`) */
  stepMins?: unknown;
  steps: TimelineStep[];
}

export interface TimelineSegment {
  stepIdx: number;
  text: string;
  kind: StepKind;
  /** Durata in minuti; 0 = step senza durata */
  mins: number;
  startsAt: Date;
  endsAt: Date;
  /** Il passo ha un'ora fissata a mano */
  pinned: boolean;
  /** Minuti di pausa prima di questo passo (0 = attaccato al precedente) */
  pauseBefore: number;
  /** Minuti di cui l'ora fissata è stata superata dal passo prima (0 = nessun conflitto) */
  conflict: number;
  /** Durata cambiata per questo menù: `mins` è quella nuova, questa è quella della ricetta */
  recipeMins: number | null;
}

export interface RecipeSchedule {
  start: Date;
  end: Date;
  /** Somma dei minuti dei passi (o prep+cook se i passi non ne hanno): durata senza pause */
  leadMins: number;
  /** true se gli orari li ha decisi l'admin (inizio spostato o ore fisse): da lì in avanti
   *  comandano loro, il servizio è solo un riferimento. false = pronta per il servizio */
  isCustom: boolean;
  /** true se almeno un passo ha l'ora fissata */
  hasPins: boolean;
  /** true se la ricetta finisce dopo l'ora di servizio */
  overshoot: boolean;
  segments: TimelineSegment[];
}

// ── Ore fissate sui passi ────────────────────────────────────────────────────
// Salvate su MenuRecipe.stepPins come `{ n: <numero di passi>, at: { "<indice>": "<ISO>" } }`:
// per indice come l'avanzamento (gli id dei passi cambiano a ogni salvataggio della ricetta),
// con `n` come guardia: se la procedura cambia numero di passi le ore fissate si ignorano.

export interface StoredStepPins {
  n: number;
  at: Record<string, string>;
}

export function parseStepPins(raw: unknown, stepsCount: number): Map<number, Date> {
  const out = new Map<number, Date>();
  if (!raw || typeof raw !== "object") return out;
  const { n, at } = raw as Partial<StoredStepPins>;
  if (n !== stepsCount || !at || typeof at !== "object") return out;
  for (const [k, v] of Object.entries(at)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= stepsCount || typeof v !== "string") continue;
    const d = new Date(v);
    if (!isNaN(d.getTime())) out.set(i, d);
  }
  return out;
}

export function serializeStepPins(pins: Map<number, Date>, stepsCount: number): StoredStepPins | null {
  if (pins.size === 0) return null;
  const at: Record<string, string> = {};
  for (const [i, d] of [...pins].sort((a, b) => a[0] - b[0])) at[String(i)] = d.toISOString();
  return { n: stepsCount, at };
}

/** Normalizza le ore fissate arrivate da una richiesta (API): null se vuote o non valide */
export function normalizeStepPins(raw: unknown): StoredStepPins | null {
  if (!raw || typeof raw !== "object") return null;
  const { n } = raw as Partial<StoredStepPins>;
  if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > 500) return null;
  const pins = parseStepPins(raw, n as number);
  return serializeStepPins(pins, n as number);
}

// ── Durate dei passi cambiate per il menù ────────────────────────────────────
// Salvate su MenuRecipe.stepMins come `{ n: <numero di passi>, mins: { "<indice>": minuti } }`,
// con la stessa guardia `n` delle ore fisse.

export interface StoredStepMins {
  n: number;
  mins: Record<string, number>;
}

/** Durata massima di un passo (7 giorni): oltre è un errore di battitura */
export const MAX_STEP_MINS = 7 * 24 * 60;

export function parseStepMins(raw: unknown, stepsCount: number): Map<number, number> {
  const out = new Map<number, number>();
  if (!raw || typeof raw !== "object") return out;
  const { n, mins } = raw as Partial<StoredStepMins>;
  if (n !== stepsCount || !mins || typeof mins !== "object") return out;
  for (const [k, v] of Object.entries(mins)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= stepsCount) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX_STEP_MINS) continue;
    out.set(i, Math.round(v));
  }
  return out;
}

export function serializeStepMins(mins: Map<number, number>, stepsCount: number): StoredStepMins | null {
  if (mins.size === 0) return null;
  const out: Record<string, number> = {};
  for (const [i, m] of [...mins].sort((a, b) => a[0] - b[0])) out[String(i)] = m;
  return { n: stepsCount, mins: out };
}

/** Normalizza le durate arrivate da una richiesta (API): null se vuote o non valide */
export function normalizeStepMins(raw: unknown): StoredStepMins | null {
  if (!raw || typeof raw !== "object") return null;
  const { n } = raw as Partial<StoredStepMins>;
  if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > 500) return null;
  return serializeStepMins(parseStepMins(raw, n as number), n as number);
}

/** Passi con le durate del menù al posto di quelle della ricetta (card, timer, «Sto cucinando») */
export function withStepMins<S extends { mins: number | null }>(steps: S[], raw: unknown): S[] {
  const mins = parseStepMins(raw, steps.length);
  if (mins.size === 0) return steps;
  return steps.map((s, i) => (mins.has(i) ? { ...s, mins: mins.get(i)! } : s));
}

// ── Calcolo ──────────────────────────────────────────────────────────────────

const MIN = 60_000;

/**
 * Orari di una ricetta. `cookStartAt` = ricetta spostata tutta (null = pronta per il servizio),
 * `pins` = ore fissate sui passi per indice.
 */
/** Il minimo che serve al calcolo (la scheda del prossimo servizio non ha il testo dei passi) */
export interface PlanRecipe {
  prep: number | null;
  cook: number | null;
  steps: { mins: number | null; kind: string; text?: string }[];
}

export function buildSchedule(
  recipe: PlanRecipe,
  serveAt: Date,
  cookStartAt: Date | null,
  pins: Map<number, Date> = new Map(),
  durations: Map<number, number> = new Map()
): RecipeSchedule {
  // durate del menù al posto di quelle della ricetta (`recipeMins` ricorda l'originale)
  const recipeMins = recipe.steps.map((s, i) => (durations.has(i) ? (s.mins ?? 0) : null));
  const steps = recipe.steps.map((s, i) => (durations.has(i) ? { ...s, mins: durations.get(i)! } : s));
  const mins = steps.map((s) => (s.mins && s.mins > 0 ? s.mins : 0));
  const kinds = steps.map((s) => toStepKind(s.kind));
  const stepsSum = mins.reduce((a, b) => a + b, 0);
  const leadMins = totalLeadMinutes({ prep: recipe.prep, cook: recipe.cook, steps: steps.map((s, i) => ({ mins: s.mins, kind: kinds[i] })) });

  // Passi senza durata (o nessun passo): una catena unica lunga prep+cook, niente ore fisse
  if (stepsSum === 0) {
    const start = cookStartAt ?? new Date(serveAt.getTime() - leadMins * MIN);
    const end = new Date(start.getTime() + leadMins * MIN);
    return {
      start,
      end,
      leadMins,
      isCustom: !!cookStartAt,
      hasPins: false,
      overshoot: end.getTime() > serveAt.getTime(),
      segments: steps.map((s, i) => ({
        stepIdx: i, text: s.text ?? "", kind: kinds[i], mins: 0, startsAt: start, endsAt: start, pinned: false, pauseBefore: 0, conflict: 0, recipeMins: recipeMins[i],
      })),
    };
  }

  const manual = !!cookStartAt || pins.size > 0;

  // Automatica: la catena dei passi finisce all'ora del servizio
  if (!manual) {
    let t = serveAt.getTime() - stepsSum * MIN;
    const segments: TimelineSegment[] = steps.map((s, i) => {
      const seg = { stepIdx: i, text: s.text ?? "", kind: kinds[i], mins: mins[i], startsAt: new Date(t), endsAt: new Date(t + mins[i] * MIN), pinned: false, pauseBefore: 0, conflict: 0, recipeMins: recipeMins[i] };
      t += mins[i] * MIN;
      return seg;
    });
    return { start: segments[0].startsAt, end: serveAt, leadMins, isCustom: false, hasPins: false, overshoot: false, segments };
  }

  // A mano: comandano gli orari decisi dall'admin, il servizio resta solo un riferimento.
  // 1) In avanti dall'inizio: ogni passo dopo il precedente, un passo con l'ora fissa alla sua ora
  //    (e quelli dopo lo seguono).
  const startAt = (cookStartAt ?? new Date(serveAt.getTime() - stepsSum * MIN)).getTime();
  const st: number[] = [];
  let t = startAt;
  for (let i = 0; i < steps.length; i++) {
    st[i] = pins.get(i)?.getTime() ?? t;
    t = st[i] + mins[i] * MIN;
  }
  // 2) All'indietro: se un'ora fissa cade prima che la catena arrivi, i passi prima (senza ora
  //    fissa) si spostano indietro per finire in tempo
  for (let i = steps.length - 2; i >= 0; i--) {
    if (!pins.has(i) && st[i] + mins[i] * MIN > st[i + 1]) st[i] = st[i + 1] - mins[i] * MIN;
  }
  // 3) In avanti: niente sovrapposizioni; un'ora fissa che non ci sta slitta ed è un conflitto
  const segments: TimelineSegment[] = [];
  let prevEnd: number | null = null;
  for (let i = 0; i < steps.length; i++) {
    let s0 = st[i];
    let conflict = 0;
    if (prevEnd != null && (s0 < prevEnd || !pins.has(i))) {
      if (pins.has(i) && s0 < prevEnd) conflict = (prevEnd - s0) / MIN;
      s0 = pins.has(i) ? Math.max(s0, prevEnd) : prevEnd;
    }
    const pauseBefore = prevEnd != null && s0 > prevEnd ? (s0 - prevEnd) / MIN : 0;
    segments.push({
      stepIdx: i,
      text: steps[i].text ?? "",
      kind: kinds[i],
      mins: mins[i],
      startsAt: new Date(s0),
      endsAt: new Date(s0 + mins[i] * MIN),
      pinned: pins.has(i),
      pauseBefore,
      conflict,
      recipeMins: recipeMins[i],
    });
    prevEnd = s0 + mins[i] * MIN;
  }

  const start = segments[0].startsAt;
  const end = new Date(prevEnd ?? start.getTime());
  return {
    start,
    end,
    leadMins,
    isCustom: true,
    hasPins: pins.size > 0,
    overshoot: end.getTime() > serveAt.getTime(),
    segments,
  };
}

/** Orari della ricetta come li salva la pagina (ISO + ore fisse grezze del DB) */
export function scheduleFor(
  recipe: PlanRecipe & { cookStartAt: string | null; stepPins?: unknown; stepMins?: unknown },
  serveAt: Date
): RecipeSchedule {
  const start = recipe.cookStartAt ? new Date(recipe.cookStartAt) : null;
  return buildSchedule(
    recipe,
    serveAt,
    start && !isNaN(start.getTime()) ? start : null,
    parseStepPins(recipe.stepPins, recipe.steps.length),
    parseStepMins(recipe.stepMins, recipe.steps.length)
  );
}

/**
 * Sposta la ricetta intera di `deltaMins` (barra trascinata, «inizia alle» cambiato): si muovono
 * l'inizio e tutte le ore fisse, quindi ogni passo slitta della stessa quantità.
 * Ritorna il nuovo cookStartAt e le nuove ore fisse.
 */
export function shiftRecipe(schedule: RecipeSchedule, pins: Map<number, Date>, deltaMins: number) {
  const cookStartAt = new Date(schedule.start.getTime() + deltaMins * MIN);
  const nextPins = new Map([...pins].map(([i, d]) => [i, new Date(d.getTime() + deltaMins * MIN)] as const));
  return { cookStartAt, pins: nextPins };
}

/** Orario di inizio di ogni passo (per lo stepper della modalità cucina). */
export function stepStartTimes(schedule: RecipeSchedule): Date[] {
  return schedule.segments.map((s) => s.startsAt);
}

export function formatClock(d: Date): string {
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

/**
 * **Forma unica dei giorni negli orari della modalità cucina** (15/12/2026): «ven 18/12», giorno
 * della settimana e data in cifre. Corta, si allinea in colonna e si confronta a colpo d'occhio;
 * il giorno della settimana è come si ragiona in cucina («il giorno prima»).
 */
export function formatDayShort(d: Date): string {
  const wd = d.toLocaleDateString("it-IT", { weekday: "short" });
  return `${wd} ${d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" })}`;
}

/** «venerdì 18/12» (selettore del giorno, intestazioni dei giorni della timeline) */
export function formatDayLong(d: Date): string {
  const wd = d.toLocaleDateString("it-IT", { weekday: "long" });
  return `${wd} ${d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" })}`;
}

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * «17:00» se è lo stesso giorno di `ref`, altrimenti «ven 18/12 · 21:30» (`formatDayShort`): un
 * «dom» da solo, sei giorni prima del servizio, sembrava il giorno dopo, e «dom 20 09:00» si
 * leggeva male (il numero del giorno attaccato all'ora).
 */
export function formatWhen(d: Date, ref: Date): string {
  if (isSameDay(d, ref)) return formatClock(d);
  return `${formatDayShort(d)} · ${formatClock(d)}`;
}

/** «ven 18 dic · 21:30 → 21:36»: la fine porta il giorno solo se è diverso da quello dell'inizio */
export function formatSpan(a: Date, b: Date, ref: Date): string {
  return `${formatWhen(a, ref)} → ${isSameDay(a, b) ? formatClock(b) : formatWhen(b, ref)}`;
}

/**
 * «ven 18/12 · 21:30»: giorno della settimana e data **sempre**, anche il giorno del servizio
 * (chip degli orari delle card in Cucina). In una sequenza di card si confronta a colpo d'occhio:
 * la data in cifre è corta e allineata, il giorno della settimana è come si pensa in cucina.
 */
export function formatDayTime(d: Date): string {
  return `${formatDayShort(d)} · ${formatClock(d)}`;
}

/** «ven 18/12 · 21:30 → 21:36»: la fine porta la data solo se è un altro giorno */
export function formatDaySpan(a: Date, b: Date): string {
  return `${formatDayTime(a)} → ${isSameDay(a, b) ? formatClock(b) : formatDayTime(b)}`;
}

/** Arrotonda un delta di minuti al multiplo di `snap` più vicino. */
export function snapMinutes(mins: number, snap = 5): number {
  return Math.round(mins / snap) * snap;
}

/** Quando è pronta rispetto al servizio: «pronta per il servizio», «… 20 min prima», «… dopo» (late) */
export function readyStatus(s: RecipeSchedule, serveAt: Date): { late: boolean; text: string } {
  const diff = Math.round((s.end.getTime() - serveAt.getTime()) / MIN);
  if (diff > 0) return { late: true, text: `pronta ${spanLabel(diff)} dopo il servizio` };
  if (diff === 0) return { late: false, text: "pronta per il servizio" };
  return { late: false, text: `pronta ${spanLabel(-diff)} prima del servizio` };
}

/** Durata lunga a parole: fino a un giorno «3h 20min», oltre «2 giorni» (190h non si legge) */
function spanLabel(mins: number): string {
  if (mins < 24 * 60) return formatMinutes(mins);
  const days = Math.round(mins / (24 * 60));
  return days === 1 ? "1 giorno" : `${days} giorni`;
}
