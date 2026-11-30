"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PlotModule } from "@/lib/plot-types";
import type { MenuScore, MonthPoint } from "@/lib/admin-stats";

/**
 * Grafici delle Statistiche (13.3) con **Observable Plot** (SVG, caricato solo su questa pagina con
 * `import()`). Ogni grafico **riempie la casella** che lo contiene (larghezza e altezza misurate):
 * è la casella di `StatsBoard` a decidere quanto spazio c'è (griglia a schermata unica o una per
 * volta sul telefono). Una tinta per grafico, presa dai token (Plot scrive attributi SVG: le `var()`
 * lì non valgono, si leggono i valori calcolati). Fumetto (`tip`) col dito o col puntatore.
 */

type Plot = PlotModule;

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

export const monthLabel = (m: string, withYear = false) => {
  const [y, mm] = m.split("-").map(Number);
  return new Date(y, mm - 1, 1).toLocaleDateString("it-IT", withYear ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
};

const comma = (n: number | null) => String(n ?? "").replace(".", ",");

/** Disegna un grafico Plot nello spazio del contenitore e lo ridisegna quando cambia misura */
function PlotBox({ draw, label }: { draw: (Plot: Plot, width: number, height: number) => Element; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lib, setLib] = useState<Plot | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let alive = true;
    void import("@observablehq/plot").then((m) => alive && setLib(m as Plot));
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, []);

  // ridisegno solo quando cambiano libreria, misura o dati (`label` riassume i dati): `draw` è una
  // funzione nuova a ogni render del genitore e ridisegnare scorrendo le pagine sarebbe uno spreco
  const drawRef = useRef(draw);
  useLayoutEffect(() => {
    drawRef.current = draw;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !lib || size.w < 40 || size.h < 60) return;
    const chart = drawRef.current(lib, size.w, size.h);
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [lib, size, label]);

  // posizione assoluta: l'SVG non deve spingere la casella (altrimenti cresce a ogni ridisegno)
  return (
    <div className="relative h-full min-h-0 w-full">
      <div ref={ref} role="img" aria-label={label} className="absolute inset-0" />
    </div>
  );
}

/** Stile comune: carattere della pagina, assi e griglia sottotono */
const base = (width: number, height: number) =>
  ({
    width,
    height,
    marginLeft: 30,
    marginRight: 8,
    marginTop: 10,
    marginBottom: 24,
    style: { fontFamily: "inherit", fontSize: "12px", color: token("grigio"), background: "transparent", overflow: "visible" },
  }) as const;

const tipStyle = () => ({ fill: "white", stroke: token("blu-150") });

/** Barre verticali su categorie in fila (mesi, voti, giorni) */
function bars<T extends object>(
  Plot: Plot,
  width: number,
  height: number,
  o: { data: T[]; x: keyof T & string; y: keyof T & string; color: string; tick: (v: string, i: number) => string; title: (d: T) => string; domain?: string[] }
) {
  const max = Math.max(1, ...o.data.map((d) => Number(d[o.y] as unknown)));
  return Plot.plot({
    ...base(width, height),
    x: { type: "band", label: null, padding: 0.22, tickSize: 0, tickFormat: o.tick, ...(o.domain ? { domain: o.domain } : {}) },
    y: { label: null, grid: true, nice: true, domain: [0, max], ticks: Math.min(4, max), tickFormat: "d", tickSize: 0 },
    marks: [
      Plot.ruleY([0], { stroke: token("blu-150") }),
      Plot.barY(o.data, { x: o.x, y: o.y, fill: token(o.color), ry1: 4 }),
      Plot.tip(o.data, Plot.pointerX({ x: o.x, y: o.y, title: o.title, ...tipStyle() })),
    ],
  });
}

export function MonthBars({ months, field, color, unit }: { months: MonthPoint[]; field: "cooks" | "reviews"; color: string; unit: (p: MonthPoint) => string }) {
  const draw = (Plot: Plot, width: number, height: number) => {
    const every = Math.max(1, Math.ceil((months.length * 34) / width)); // un'etichetta ogni N mesi se stretto
    return bars(Plot, width, height, {
      data: months,
      x: "month",
      y: field,
      color,
      tick: (m, i) => (i % every ? "" : monthLabel(m)),
      title: (p) => `${monthLabel(p.month, true)}\n${unit(p)}`,
    });
  };
  return <PlotBox draw={draw} label={months.map((m) => `${monthLabel(m.month, true)}: ${unit(m)}`).join("; ")} />;
}

export function RatingDistribution({ dist }: { dist: number[] }) {
  const data = dist.map((n, i) => ({ vote: String(i + 1), n }));
  const total = dist.reduce((s, n) => s + n, 0);
  const draw = (Plot: Plot, width: number, height: number) =>
    bars(Plot, width, height, {
      data,
      x: "vote",
      y: "n",
      color: "oro-500",
      domain: data.map((d) => d.vote),
      tick: (v) => v,
      title: (d) => `Voto ${d.vote}\n${d.n} ${d.n === 1 ? "volta" : "volte"} · ${total ? Math.round((d.n / total) * 100) : 0}%`,
    });
  return <PlotBox draw={draw} label={data.map((d) => `voto ${d.vote}: ${d.n}`).join("; ")} />;
}

const WEEK = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
const WEEK_LONG = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];

export function WeekdayBars({ weekdays }: { weekdays: number[] }) {
  const data = weekdays.map((n, i) => ({ day: WEEK[i], i, n }));
  const draw = (Plot: Plot, width: number, height: number) =>
    bars(Plot, width, height, {
      data,
      x: "day",
      y: "n",
      color: "area-ricette",
      domain: WEEK,
      tick: (v) => v,
      title: (d) => `${WEEK_LONG[d.i]}\n${d.n} ${d.n === 1 ? "cottura" : "cotture"}`,
    });
  return <PlotBox draw={draw} label={data.map((d) => `${WEEK_LONG[d.i]}: ${d.n}`).join("; ")} />;
}

/** Date delle cene come tacche, almeno 60px l'una dall'altra (`span` = larghezza utile in px) */
function dinnerTicks(days: Date[], span: number) {
  if (days.length < 2) return days;
  const t0 = days[0].getTime();
  const range = days[days.length - 1].getTime() - t0 || 1;
  const out: Date[] = [];
  let last = -Infinity;
  for (const d of days) {
    const px = ((d.getTime() - t0) / range) * span;
    if (px - last >= 60) {
      out.push(d);
      last = px;
    }
  }
  return out;
}

export function MenuScores({ scores }: { scores: MenuScore[] }) {
  const data = scores.map((s) => ({ ...s, day: new Date(s.date) }));
  // con pochi menù il nome sta scritto accanto al punto; con tanti resta nel fumetto
  const named = data.length <= 8;
  const draw = (Plot: Plot, width: number, height: number) =>
    Plot.plot({
      ...base(width, height),
      marginLeft: 26,
      marginRight: named ? 24 : 8,
      marginTop: named ? 22 : 10,
      x: {
        type: "time",
        label: null,
        tickSize: 0,
        // tacche sulle date delle cene, saltando quelle troppo vicine alla precedente
        ticks: dinnerTicks(data.map((d) => d.day), width - 26 - (named ? 24 : 8) - 2 * (named ? Math.min(70, width / 5) : 20)),
        inset: named ? Math.min(70, width / 5) : 20, // spazio ai lati per i nomi
        tickFormat: (d: Date) => d.toLocaleDateString("it-IT", { day: "numeric", month: "short" }).replace(".", ""),
      },
      y: { label: null, grid: true, domain: [1, 10], ticks: [2, 4, 6, 8, 10], tickSize: 0 },
      r: { range: [5, 13] },
      marks: [
        Plot.dot(data, { x: "day", y: "avg", r: "count", fill: token("area-menu"), stroke: "white", strokeWidth: 2 }),
        // un nome sopra e uno sotto: due cene vicine non si coprono
        ...(named
          ? [0, 1].map((odd) =>
              Plot.text(
                data.filter((_, i) => i % 2 === odd),
                {
                  x: "day",
                  y: "avg",
                  text: (d: (typeof data)[number]) => (d.name.length > 24 ? d.name.slice(0, 23) + "…" : d.name),
                  dy: odd ? 20 : -18,
                  fill: token("blu-950"),
                  fontWeight: 600,
                  fontSize: 11,
                }
              )
            )
          : []),
        Plot.tip(
          data,
          Plot.pointer({
            x: "day",
            y: "avg",
            title: (d: (typeof data)[number]) =>
              `${d.name}\n${d.day.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}\nmedia ${comma(d.avg)} · ${d.count} voti`,
            ...tipStyle(),
          })
        ),
      ],
    });
  return <PlotBox draw={draw} label={scores.map((s) => `${s.name}: media ${comma(s.avg)} su ${s.count} voti`).join("; ")} />;
}
