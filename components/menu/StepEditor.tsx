"use client";
import { useMemo, useState } from "react";
import { clsx } from "clsx";
import { AlarmClock, ChevronLeft, ChevronRight, Pin, RotateCcw } from "lucide-react";
import { Button, IconButton } from "@/components/ds/Button";
import { Field } from "@/components/ds/Field";
import { MAX_STEP_MINS, formatClock, formatDayLong, formatDayShort, formatWhen, type RecipeSchedule, type TimelineSegment } from "@/lib/cook-timeline";
import { formatMinutes } from "@/lib/types";
import type { StepChange } from "@/components/menu/CookPlanner";

/** −5 / +5 della durata: il numero sul bottone dice di quanto cambia */
const STEP_BTN =
  "tabular hit-44 inline-flex h-(--h-btn) shrink-0 items-center justify-center rounded-ctl border border-blu-200 bg-white px-3 font-bold text-blu-800 hover:bg-blu-100 focus-visible:ring-[3px] focus-visible:ring-blu-600/35 focus-visible:outline-none";

/*
 * 13.13 · Editor di **un passo** della modalità cucina (15/12/2026), lo stesso in due posti: nel pannello
 * della ricetta del Programma (`RecipePlanPanel`, sotto la riga del passo) e nelle card della vista
 * Cucina (in una finestra, per cambiare al volo quando i tempi cambiano davvero).
 * - **Ora** (giorno ‹ › e ora): cambiata diventa un'ora fissa, i passi prima si spostano per finire
 *   in tempo e quelli dopo la seguono (regola in `lib/cook-timeline.ts`).
 * - **Durata in questo menù** (−5 / minuti / +5, scritti sui bottoni; «Come nella ricetta»): la ricetta salvata non cambia.
 * L'esito si vede prima di salvare (`preview`); il salvataggio è una PATCH sola (`StepChange`).
 */

const pad = (n: number) => String(n).padStart(2, "0");
const toTimeValue = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Orario di un passo come **comando** (ora fissa e durata): bottoncino con la puntina, pieno
 * `blu-800` se l'ora è fissa, bianco se no. Il giorno sta sopra l'ora quando non è quello di
 * riferimento. Riempie la sua colonna (`w-full`): così non tocca mai il bordo.
 */
export function StepTimeChip({
  seg,
  refDate,
  onClick,
  expanded,
  disabled = false,
}: {
  seg: TimelineSegment;
  refDate: Date;
  onClick: () => void;
  expanded?: boolean;
  disabled?: boolean;
}) {
  const otherDay = seg.startsAt.toDateString() !== refDate.toDateString();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      aria-label={`${formatClock(seg.startsAt)}: ${seg.pinned ? "cambia l'ora fissa o la durata" : "fissa l'ora o cambia la durata di questo passo"}`}
      className={clsx(
        "hit-44 tabular flex w-full min-w-0 flex-col items-start justify-center self-start rounded-[0.5625rem] border px-1.5 py-1 text-left leading-tight font-bold transition-colors disabled:cursor-default",
        seg.pinned
          ? "border-blu-800 bg-blu-800 text-white enabled:hover:bg-blu-950"
          : expanded
          ? "border-blu-600 bg-blu-100"
          : "border-blu-200 bg-white enabled:hover:bg-blu-100 disabled:border-transparent disabled:bg-transparent disabled:text-grigio"
      )}
    >
      {otherDay && (
        <small className={clsx("block text-[0.6875rem] font-semibold whitespace-nowrap", seg.pinned ? "text-blu-150" : "text-grigio")}>
          {formatDayShort(seg.startsAt)}
        </small>
      )}
      <span className="flex w-full items-center justify-between gap-1">
        {formatClock(seg.startsAt)}
        {!disabled && <Pin className={clsx("size-3 shrink-0", seg.pinned ? "text-white" : "text-blu-600")} aria-hidden />}
      </span>
    </button>
  );
}

export function StepEditor({
  seg,
  idx,
  serveAt,
  onChange,
  preview,
  onClose,
  showTitle = true,
}: {
  seg: TimelineSegment;
  idx: number;
  serveAt: Date;
  onChange: (change: StepChange) => void;
  preview: (change: StepChange) => RecipeSchedule | null;
  onClose: () => void;
  /** «testo del passo» in cima (nella finestra il titolo lo dà già il `Modal`) */
  showTitle?: boolean;
}) {
  const [day, setDay] = useState<Date>(() => startOfDay(seg.startsAt));
  const [time, setTime] = useState(() => toTimeValue(seg.startsAt));
  const [minsText, setMinsText] = useState(() => String(seg.mins));

  const draft = useMemo(() => {
    const [h, m] = time.split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    const d = new Date(day);
    d.setHours(h, m, 0, 0);
    return d;
  }, [time, day]);

  // Cosa cambia salvando: l'ora diventa fissa solo se è stata cambiata (o se lo era già), la durata
  // solo se è diversa; tornata uguale a quella della ricetta, la durata del menù si toglie
  const recipeMins = seg.recipeMins ?? seg.mins;
  const draftMins = /^\d+$/.test(minsText.trim()) ? Number(minsText) : null;
  const minsValid = draftMins != null && draftMins <= MAX_STEP_MINS;
  const change: StepChange = {};
  if (draft && (seg.pinned || Math.abs(draft.getTime() - seg.startsAt.getTime()) >= 60_000)) change.at = draft;
  if (minsValid && draftMins !== seg.mins) change.mins = draftMins === recipeMins ? null : draftMins;
  const changed = change.at !== undefined || change.mins !== undefined;
  const result = changed ? preview(change) : null;

  const save = () => {
    if (changed) onChange(change);
    onClose();
  };
  const stepBy = (d: number) => setMinsText(String(Math.min(MAX_STEP_MINS, Math.max(0, (draftMins ?? seg.mins) + d))));

  return (
    <div className="flex flex-col gap-2.5">
      {showTitle && <p className="line-clamp-2 text-[0.875rem] font-bold">«{seg.text}»</p>}
      <div className="flex items-center justify-between gap-2 rounded-ctl bg-blu-100 p-1">
        <IconButton label="Giorno prima" onClick={() => setDay((d) => addDays(d, -1))}>
          <ChevronLeft />
        </IconButton>
        <span className="min-w-0 flex-1 truncate text-center font-semibold first-letter:uppercase">
          {formatDayLong(day)}
        </span>
        <IconButton label="Giorno dopo" onClick={() => setDay((d) => addDays(d, 1))}>
          <ChevronRight />
        </IconButton>
      </div>
      <Field label="Inizia alle">
        {(p) => (
          <input
            {...p}
            type="time"
            step={300}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="tabular h-(--h-btn-lg) w-full rounded-ctl border border-blu-200 bg-white px-3 text-center text-2xl font-bold focus:border-blu-600 focus:ring-[3px] focus:ring-blu-600/18 focus:outline-none"
          />
        )}
      </Field>
      <Field label="Durata in questo menù">
        {(p) => (
          <div className="flex items-center gap-2">
            <button type="button" aria-label="5 minuti in meno" onClick={() => stepBy(-5)} className={STEP_BTN}>
              −5
            </button>
            <input
              {...p}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_STEP_MINS}
              step={5}
              value={minsText}
              onChange={(e) => setMinsText(e.target.value)}
              className="tabular h-(--h-btn) w-[5.5rem] rounded-ctl border border-blu-200 bg-white px-2 text-center text-lg font-bold focus:border-blu-600 focus:ring-[3px] focus:ring-blu-600/18 focus:outline-none"
            />
            <span className="text-[0.875rem] text-grigio">min</span>
            <button type="button" aria-label="5 minuti in più" onClick={() => stepBy(5)} className={STEP_BTN}>
              +5
            </button>
          </div>
        )}
      </Field>
      {!minsValid && <p className="text-xs font-semibold text-rosa">Scrivi i minuti come numero intero (al massimo 7 giorni).</p>}
      {minsValid && draftMins !== recipeMins && (
        <Button variant="ghost" size="sm" icon={<RotateCcw />} className="self-start" onClick={() => setMinsText(String(recipeMins))}>
          Come nella ricetta ({formatMinutes(recipeMins) || "0 min"})
        </Button>
      )}

      {result && <EditorOutcome result={result} idx={idx} serveAt={serveAt} />}
      {/* una riga per azione secondaria: niente bottoni che traboccano */}
      {seg.pinned && (
        <Button
          variant="ghost"
          icon={<RotateCcw />}
          className="self-start"
          onClick={() => {
            onChange({ at: null });
            onClose();
          }}
        >
          Togli l&apos;ora fissa
        </Button>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Annulla
        </Button>
        <Button onClick={save} disabled={!draft || !minsValid}>
          Salva
        </Button>
      </div>
    </div>
  );
}

/** Esito della modifica, prima di salvare: quando finisce, la pausa che si crea, lo sforamento */
function EditorOutcome({ result, idx, serveAt }: { result: RecipeSchedule; idx: number; serveAt: Date }) {
  const seg = result.segments[idx];
  return (
    <p className="text-[0.8125rem] leading-snug text-grigio">
      <AlarmClock className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
      Finisce alle <b className="tabular text-blu-950">{formatWhen(seg.endsAt, serveAt)}</b>.
      {idx > 0 && seg.pauseBefore > 0 && (
        <>
          {" "}Prima, <b className="text-blu-950">pausa di {formatMinutes(Math.round(seg.pauseBefore))}</b> dopo «{result.segments[idx - 1].text}».
        </>
      )}
      {idx < result.segments.length - 1 && " I passi dopo lo seguono."}
      {result.overshoot && (
        <b className="mt-1 block text-rosa">Così la ricetta è pronta alle {formatWhen(result.end, serveAt)}, dopo il servizio.</b>
      )}
    </p>
  );
}
