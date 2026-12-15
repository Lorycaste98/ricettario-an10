// Calcolo del "quando iniziare" una ricetta in funzione della data/ora di servizio
// di un menù. Condiviso tra pagina dettaglio menù ed eventuali altri usi.

import { type StepKind } from "@/lib/types";

export interface SchedulableStep {
  mins: number | null;
  kind: StepKind;
}

export interface SchedulableRecipe {
  prep: number | null;
  cook: number | null;
  steps?: SchedulableStep[];
}

/**
 * Tempo totale (in minuti) che intercorre tra l'inizio delle preparazioni e il
 * servizio: somma di TUTTI i minuti degli step (prep + cottura + attesa).
 * Se gli step non hanno minuti, ripiega su `prep + cook`.
 */
export function totalLeadMinutes(recipe: SchedulableRecipe): number {
  const stepsSum = (recipe.steps ?? []).reduce((s, st) => s + (st.mins ?? 0), 0);
  if (stepsSum > 0) return stepsSum;
  return (recipe.prep ?? 0) + (recipe.cook ?? 0);
}

/**
 * Combina la data del menù (ISO o Date) con un orario di servizio "HH:mm".
 * Se `servingTime` è assente usa mezzanotte (granularità giorno).
 * Ritorna { serveAt, hasTime } o null se la data manca.
 */
export function resolveServeAt(
  date: string | Date | null,
  servingTime: string | null
): { serveAt: Date; hasTime: boolean } | null {
  if (!date) return null;
  const base = typeof date === "string" ? new Date(date) : new Date(date.getTime());
  if (isNaN(base.getTime())) return null;
  const match = servingTime?.match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    base.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return { serveAt: base, hasTime: true };
  }
  base.setHours(0, 0, 0, 0);
  return { serveAt: base, hasTime: false };
}
