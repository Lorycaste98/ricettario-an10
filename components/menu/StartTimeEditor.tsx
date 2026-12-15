"use client";
import { useMemo, useState, type ReactNode } from "react";
import { AlarmClock, ChevronLeft, ChevronRight, Pencil, RotateCcw } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button, IconButton } from "@/components/ds/Button";
import { Field } from "@/components/ds/Field";
import { Segmented } from "@/components/ds/Controls";
import { formatClock, formatDayLong, formatSpan, formatWhen } from "@/lib/cook-timeline";
import { formatMinutes } from "@/lib/types";

// Orari "a mano" di una ricetta in modalità cucina (15/12/2026): si sceglie se decidere
// l'**inizio** o la **fine** (giorno + ora) e l'altro estremo si calcola dalla durata della
// ricetta, pause comprese. Salvare sposta tutta la ricetta (ore fisse dei passi comprese):
// da lì comandano questi orari, il servizio resta un riferimento (lib/cook-timeline.ts).
// Tre vesti: `card` (chip delle card della vista Cucina, scritta da `label`), `panel` (riga degli orari nel
// pannello della ricetta del programma), `lane` (etichetta compatta). Input nativo <input
// type="time"> (tastierino orario su mobile) più il giorno, per le ricette fatte il giorno prima.

const pad = (n: number) => String(n).padStart(2, "0");
const toTimeValue = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const MIN = 60_000;

type Edge = "start" | "end";

export function StartTimeEditor({
  recipeName,
  start,
  isCustom,
  leadMins = 0,
  serveAt,
  onChange,
  onReset,
  variant = "lane",
  label,
  className = "",
}: {
  recipeName: string;
  start: Date;
  /** true se gli orari li ha decisi l'admin, false = automatici (pronta per il servizio) */
  isCustom: boolean;
  /** Durata da inizio a fine, pause comprese: lega inizio e fine */
  leadMins?: number;
  /** Ora di servizio del menù: riferimento e avviso "finisce dopo il servizio" */
  serveAt?: Date;
  /** Nuovo inizio della ricetta (anche quando si è scelta la fine) */
  onChange: (start: Date) => void;
  onReset: () => void;
  variant?: "lane" | "card" | "panel";
  /** Scritta del chip `card` (default «inizia alle …») */
  label?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [edge, setEdge] = useState<Edge>("start");
  const [time, setTime] = useState(() => toTimeValue(start));
  const [day, setDay] = useState<Date>(() => startOfDay(start));
  const end = new Date(start.getTime() + leadMins * MIN);
  const ref = serveAt ?? start;

  const load = (e: Edge, at: Date) => {
    setEdge(e);
    setTime(toTimeValue(at));
    setDay(startOfDay(at));
  };
  const openDialog = () => {
    load("start", start);
    setOpen(true);
  };

  // Istante scelto (giorno + ora); null se l'ora non è valida
  const picked = useMemo(() => {
    const [h, m] = time.split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    const d = new Date(day);
    d.setHours(h, m, 0, 0);
    return d;
  }, [time, day]);

  const draftStart = picked ? (edge === "start" ? picked : new Date(picked.getTime() - leadMins * MIN)) : null;
  const draftEnd = draftStart ? new Date(draftStart.getTime() + leadMins * MIN) : null;
  const overshoot = !!(draftEnd && serveAt && draftEnd.getTime() > serveAt.getTime());

  // Cambiando «Inizio | Fine» il campo mostra l'altro estremo dello stesso orario
  const switchEdge = (e: Edge) => {
    if (e === edge) return;
    if (draftStart && draftEnd) load(e, e === "start" ? draftStart : draftEnd);
    else setEdge(e);
  };

  const save = () => {
    if (draftStart) onChange(draftStart);
    setOpen(false);
  };
  const reset = () => {
    onReset();
    setOpen(false);
  };

  const trigger =
    variant === "card" ? (
      // Chip «inizia alle»: giallo = tempo; bordo arancio se gli orari li ha decisi l'admin
      <button
        type="button"
        onClick={openDialog}
        title="Cambia gli orari della ricetta"
        className={`tabular inline-flex h-7 items-center gap-1 rounded-full border bg-giallo-100 px-2.5 text-xs font-bold text-giallo-ink transition-[filter] hover:brightness-95 ${
          isCustom ? "border-arancio" : "border-transparent"
        } ${className}`}
      >
        <AlarmClock className="size-3.5 shrink-0" aria-hidden /> {label ?? <>inizia alle {formatWhen(start, ref)}</>}
        <Pencil className="size-3 shrink-0" aria-hidden />
      </button>
    ) : variant === "panel" ? (
      <Button size="sm" variant="secondary" icon={<Pencil />} onClick={openDialog} className={className}>
        Cambia orari
      </Button>
    ) : (
      <button
        type="button"
        onClick={openDialog}
        title="Cambia gli orari della ricetta"
        className={`tabular inline-flex items-center gap-1 rounded-md px-1 text-xs text-grigio transition-colors hover:bg-blu-100 hover:text-blu-950 ${className}`}
      >
        {formatSpan(start, end, ref)}
        <Pencil className="size-3" aria-hidden />
      </button>
    );

  return (
    <>
      {trigger}

      <Modal open={open} onClose={() => setOpen(false)} title="Orari della ricetta" size="sm">
        <div className="flex flex-col gap-3">
          <p className="truncate font-bold">{recipeName}</p>

          <Segmented<Edge>
            label="Cosa vuoi decidere"
            value={edge}
            onChange={switchEdge}
            options={[
              { value: "start", label: "Inizio" },
              { value: "end", label: "Fine" },
            ]}
          />

          {/* Giorno: le ricette lunghe (o fatte prima e conservate) possono stare in altri giorni */}
          <div className="flex items-center justify-between gap-2 rounded-ctl bg-blu-100 p-1">
            <IconButton label="Giorno precedente" onClick={() => setDay((d) => addDays(d, -1))}>
              <ChevronLeft />
            </IconButton>
            <span className="min-w-0 flex-1 truncate text-center font-semibold first-letter:uppercase">
              {formatDayLong(day)}
            </span>
            <IconButton label="Giorno successivo" onClick={() => setDay((d) => addDays(d, 1))}>
              <ChevronRight />
            </IconButton>
          </div>

          <Field label={edge === "start" ? "Inizia alle" : "Pronta alle"}>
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
          {edge === "end" && serveAt && (
            <Button size="sm" variant="tonal" icon={<AlarmClock />} className="self-start" onClick={() => load("end", serveAt)}>
              All&apos;ora del servizio ({formatClock(serveAt)})
            </Button>
          )}

          {/* Esito: l'altro estremo, calcolato dalla durata */}
          {draftStart && draftEnd && (
            <p className="text-[0.875rem] leading-snug text-grigio">
              {edge === "start" ? "Pronta alle " : "Inizia alle "}
              <b className="tabular text-blu-950">{formatWhen(edge === "start" ? draftEnd : draftStart, ref)}</b>
              {leadMins > 0 && <> · {formatMinutes(Math.round(leadMins))} in tutto</>}
            </p>
          )}
          {overshoot && serveAt && (
            <p className="rounded-ctl border border-rosa-200 bg-rosa-50 px-3 py-2 text-[0.875rem] font-semibold text-rosa">
              Finisce dopo il servizio delle {formatClock(serveAt)}.
            </p>
          )}


          {/* Azione secondaria su una riga sua: la finestra è larga 360px a ogni schermo */}
          <div className="mt-1 flex flex-col gap-2">
            {isCustom && (
              <Button variant="ghost" icon={<RotateCcw />} onClick={reset} className="self-start">
                Orari automatici
              </Button>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Annulla
              </Button>
              <Button onClick={save} disabled={!draftStart}>
                Salva
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
