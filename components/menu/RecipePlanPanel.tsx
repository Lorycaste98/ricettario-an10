"use client";
import { useState } from "react";
import { clsx } from "clsx";
import { Check, ChevronRight, RotateCcw, TriangleAlert, X } from "lucide-react";
import { Button, IconButton } from "@/components/ds/Button";
import { StepKindTag } from "@/components/ds/Tag";
import { formatSpan, readyStatus, type RecipeSchedule, type TimelineRecipe } from "@/lib/cook-timeline";
import { formatMinutes } from "@/lib/types";
import { StartTimeEditor } from "@/components/menu/StartTimeEditor";
import { StepEditor, StepTimeChip } from "@/components/menu/StepEditor";
import type { LaneProgress } from "@/components/menu/CookTimeline";
import type { StepChange } from "@/components/menu/CookPlanner";

/*
 * 13.11 · pannello di una ricetta nel programma della modalità cucina (15/12/2026): orari di ogni
 * passo, pause, **ore fisse** con il loro editor, e lo stato della ricetta (pronta per
 * il servizio / prima / dopo). Lo stesso pannello sta a destra della timeline (contenitore largo),
 * sotto (medio). Sul telefono non c'è: il Programma lì è un'agenda da leggere.
 * La regola degli orari è in `lib/cook-timeline.ts` (gli orari decisi a mano comandano, il
 * servizio è un riferimento); l'editor mostra l'esito prima di salvare (`preview`): quando
 * finisce, la pausa che si crea, se sfora il servizio.
 * Strada C: **l'orario del passo è il comando** dell'ora fissa (sottolineato tratteggiato, la
 * puntina piccola solo accanto alle ore già fissate: niente colonna di bottoni); i passi già fatti
 * sono spuntati; «Apri in Cucina» porta alla card della ricetta.
 */

export function RecipePlanPanel({
  recipe,
  schedule,
  serveAt,
  progress,
  onOpenCard,
  onClose,
  onShift,
  onChangeStep,
  onResetAll,
  preview,
}: {
  recipe: TimelineRecipe;
  schedule: RecipeSchedule;
  serveAt: Date;
  /** Passi fatti e stato (spunte sui passi) */
  progress?: LaneProgress;
  /** «Apri in Cucina»: vista Cucina sulla card della ricetta */
  onOpenCard?: () => void;
  onClose: () => void;
  /** Sposta tutta la ricetta di N minuti (dialog «Cambia orari»: inizio o fine) */
  onShift: (deltaMins: number) => void;
  /** Ora fissa (null = toglila) e/o durata (null = quella della ricetta) di un passo */
  onChangeStep: (stepIdx: number, change: StepChange) => void;
  onResetAll: () => void;
  /** Orari con quella modifica, prima di salvare */
  preview: (stepIdx: number, change: StepChange) => RecipeSchedule | null;
}) {
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [openText, setOpenText] = useState<number | null>(null);
  const status = readyStatus(schedule, serveAt);
  const isDone = (i: number) => progress?.state === "cooked" || (!!progress && i < progress.done);

  const body = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-start gap-2">
        <p className={clsx("tabular text-[0.875rem]", status.late ? "font-semibold text-rosa" : "text-grigio")}>
          {formatSpan(schedule.start, schedule.end, serveAt)} · {status.text}
        </p>
        <span className="flex flex-wrap items-center gap-1">
        <StartTimeEditor
          variant="panel"
          recipeName={recipe.name}
          start={schedule.start}
          isCustom={schedule.isCustom}
          leadMins={(schedule.end.getTime() - schedule.start.getTime()) / 60_000}
          serveAt={serveAt}
          onChange={(start) => onShift(Math.round((start.getTime() - schedule.start.getTime()) / 60_000))}
          onReset={onResetAll}
        />
        {onOpenCard && (
          <Button size="sm" variant="ghost" onClick={onOpenCard}>
            Apri in Cucina <ChevronRight className="size-[1.05em]" aria-hidden />
          </Button>
        )}
        </span>
      </div>

      {/* stato, non istruzioni: i comandi (puntina, «Cambia orari») si spiegano da soli */}
      <p className="text-(length:--fs-meta) font-semibold text-grigio">{schedule.isCustom ? "Orari decisi a mano" : "Orari automatici"}</p>

      <ol className="flex flex-col">
        {schedule.segments.map((s, i) => {
          const editing = editIdx === i;
          return (
            <li key={i}>
              {s.pauseBefore > 0 && (
                <div className="flex items-center gap-2 border-b border-blu-100 py-1.5 pl-[5.5rem] text-xs text-grigio">
                  <span className="flex-1 border-t-2 border-dotted border-blu-250" />
                  pausa {formatMinutes(Math.round(s.pauseBefore))}
                  <span className="flex-1 border-t-2 border-dotted border-blu-250" />
                </div>
              )}
              <div className={clsx("grid grid-cols-[5rem_1fr] items-start gap-2 border-b border-blu-100 py-2", editing && "border-b-0")}>
                {/* l'orario è il comando del passo (ora fissa e durata) */}
                <StepTimeChip seg={s} refDate={serveAt} expanded={editing} onClick={() => setEditIdx(editing ? null : i)} />
                <span className={clsx("min-w-0 text-[0.875rem] leading-snug", isDone(i) && "text-grigio")}>
                  {/* per programmare basta l'inizio del passo: due righe, il tocco lo apre tutto */}
                  <button
                    type="button"
                    onClick={() => setOpenText((o) => (o === i ? null : i))}
                    aria-expanded={openText === i}
                    className={clsx("w-full text-left", openText !== i && "line-clamp-2")}
                  >
                    {isDone(i) && <Check className="mr-1 inline size-3.5 align-[-2px] text-verde" aria-label="fatto" />}
                    {s.text}
                  </button>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <StepKindTag kind={s.kind} duration={s.mins > 0 ? formatMinutes(s.mins) : undefined} />
                    {s.recipeMins != null && (
                      <span className="text-xs font-semibold text-blu-800">
                        durata del menù · nella ricetta {formatMinutes(s.recipeMins) || "0 min"}
                      </span>
                    )}
                  </span>
                  {s.conflict > 0 && (
                    <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-rosa">
                      <TriangleAlert className="size-3.5 shrink-0" aria-hidden /> Il passo prima finisce dopo: slitta di {formatMinutes(Math.round(s.conflict))}
                    </span>
                  )}
                </span>
              </div>
              {editing && (
                <div className="mb-2 rounded-ctl border border-blu-200 bg-blu-50 p-3">
                  <StepEditor
                    seg={s}
                    idx={i}
                    serveAt={serveAt}
                    onChange={(change) => onChangeStep(i, change)}
                    preview={(change) => preview(i, change)}
                    onClose={() => setEditIdx(null)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {schedule.isCustom && (
        <Button variant="ghost" icon={<RotateCcw />} onClick={onResetAll} className="self-start">
          Tutto automatico
        </Button>
      )}
    </div>
  );

  return (
    <div className="flex h-full max-h-[80dvh] flex-col overflow-hidden rounded-card border border-blu-150 bg-white">
      <div className="flex items-start gap-2 px-(--pad) pt-(--pad) pb-2">
        <h3 className="min-w-0 flex-1 text-[1.1875rem] leading-tight font-bold">{recipe.name}</h3>
        <IconButton label="Chiudi il pannello" onClick={onClose}>
          <X />
        </IconButton>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--pad) pb-(--pad)">{body}</div>
    </div>
  );
}
