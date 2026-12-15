"use client";
import { useSyncExternalStore } from "react";
import { AlarmClock } from "lucide-react";
import { Tag } from "@/components/ds/Tag";
import { resolveServeAt } from "@/lib/cook-schedule";
import { formatDayShort, formatDayTime, scheduleFor, type PlanRecipe } from "@/lib/cook-timeline";

/*
 * «Inizia alle …» di una ricetta nelle righe del dettaglio menù (15/12/2026). Segue gli orari
 * decisi in modalità cucina (`cookStartAt`, ore fisse dei passi) con la stessa regola del
 * programma (`scheduleFor`): prima li ignorava e, cambiati gli orari in cucina, il menù mostrava
 * ancora quelli calcolati dal servizio («sembra salvato solo sul dispositivo»). Calcolato nel
 * browser: sul server (UTC) ora e giorno uscivano nel fuso sbagliato.
 */

const noop = () => () => {};

export function RecipeStartTag({
  recipe,
  cookStartAt,
  stepPins,
  stepMins,
  date,
  servingTime,
}: {
  recipe: PlanRecipe;
  cookStartAt: string | null;
  stepPins: unknown;
  /** Durate dei passi cambiate per il menù */
  stepMins?: unknown;
  date: string | Date | null;
  servingTime: string | null;
}) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  if (!hydrated) return null;
  const serve = resolveServeAt(date, servingTime);
  if (!serve) return null;
  const s = scheduleFor({ ...recipe, cookStartAt, stepPins, stepMins }, serve.serveAt);
  if (s.leadMins <= 0) return null;
  // giorno e data sempre, come i chip delle card in modalità cucina («Inizia sab 26/12 · 15:00»)
  const label = serve.hasTime || s.isCustom ? `Inizia ${formatDayTime(s.start)}` : `Inizia ${formatDayShort(s.start)}`;
  return (
    <Tag tone="wait" icon={<AlarmClock />}>
      {label}
    </Tag>
  );
}
