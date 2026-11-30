"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PlotModule } from "@/lib/plot-types";
import { CalendarRange, Star, TrendingUp } from "lucide-react";
import { PotIcon } from "@/components/icons";
import type { MenuScore, MonthPoint } from "@/lib/admin-stats";

/**
 * Grafici delle Statistiche (13.3) con **Observable Plot** (SVG, caricato solo su questa pagina con
 * `import()`): quello che le classifiche non dicono, cioè il **tempo** e la **forma** dei voti.
 * - Cotture per mese · Voti degli ospiti per mese (due grafici, mai un doppio asse);
 * - Come votano gli ospiti: quanti voti per ogni numero 1–10;
 * - Voto medio per menù: un punto per menù sulla sua data, grande quanto i voti ricevuti.
 * Una tinta per grafico, presa dai token (Plot scrive attributi SVG: le `var()` lì non valgono, si
 * leggono i valori calcolati). Il fumetto (`tip`) segue il dito o il puntatore.
 */

type Plot = PlotModule;

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const monthLabel = (m: string, withYear = false) => {
  const [y, mm] = m.split("-").map(Number);
  const d = new Date(y, mm - 1, 1);
  return d.toLocaleDateString("it-IT", withYear ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
};

/** Disegna un grafico Plot nella larghezza del contenitore e lo ridisegna quando cambia */
function PlotBox({ draw, height, label }: { draw: (Plot: Plot, width: number) => Element; height: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lib, setLib] = useState<Plot | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let alive = true;
    void import("@observablehq/plot").then((m) => alive && setLib(m as Plot));
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !lib || !width) return;
    const chart = draw(lib, width);
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [lib, width, draw]);

  return <div ref={ref} role="img" aria-label={label} className="w-full" style={{ minHeight: height }} />;
}

function ChartCard({ title, hint, icon, children, wide }: { title: string; hint: string; icon: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-card border border-blu-150 bg-white ${wide ? "@min-[760px]:col-span-2" : ""}`}>
      <header className="flex items-start gap-2.5 px-4 pt-3.5 pb-1">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[0.6rem] bg-adm-100 text-adm-900 [&_svg]:size-4">{icon}</span>
        <div className="min-w-0">
          <h2 className="leading-tight font-bold">{title}</h2>
          <p className="text-(length:--fs-meta) text-grigio">{hint}</p>
        </div>
      </header>
      <div className="px-3 pb-3">{children}</div>
    </section>
  );
}

/** Stile comune: carattere della pagina, assi e griglia sottotono */
const base = (width: number, height: number) =>
  ({
    width,
    height,
    marginLeft: 32,
    marginRight: 8,
    marginTop: 12,
    marginBottom: 28,
    style: { fontFamily: "inherit", fontSize: "12px", color: token("grigio"), background: "transparent", overflow: "visible" },
  }) as const;

function MonthBars({ months, field, color, unit }: { months: MonthPoint[]; field: "cooks" | "reviews"; color: string; unit: (p: MonthPoint) => string }) {
  const draw = (Plot: Plot, width: number) => {
    // sul telefono un'etichetta ogni 2–3 mesi
    const every = Math.max(1, Math.ceil((months.length * 34) / width));
    const max = Math.max(1, ...months.map((m) => m[field]));
    return Plot.plot({
      ...base(width, 200),
      x: { type: "band", label: null, padding: 0.25, tickSize: 0, tickFormat: (m: string, i: number) => (i % every ? "" : monthLabel(m)) },
      y: { label: null, grid: true, nice: true, domain: [0, max], ticks: Math.min(4, max), tickFormat: "d", tickSize: 0 },
      marks: [
        Plot.ruleY([0], { stroke: token("blu-150") }),
        Plot.barY(months, { x: "month", y: field, fill: token(color), ry1: 4 }),
        Plot.tip(
          months,
          Plot.pointerX({
            x: "month",
            y: field,
            title: (p: MonthPoint) => `${monthLabel(p.month, true)}\n${unit(p)}`,
            fill: "white",
            stroke: token("blu-150"),
          })
        ),
      ],
    });
  };
  return <PlotBox draw={draw} height={200} label={months.map((m) => `${monthLabel(m.month, true)}: ${unit(m)}`).join("; ")} />;
}

function RatingDistribution({ dist }: { dist: number[] }) {
  const data = dist.map((n, i) => ({ vote: String(i + 1), n }));
  const total = dist.reduce((s, n) => s + n, 0);
  const draw = (Plot: Plot, width: number) =>
    Plot.plot({
      ...base(width, 180),
      x: { type: "band", label: null, padding: 0.2, tickSize: 0, domain: data.map((d) => d.vote) },
      y: { label: null, grid: true, nice: true, ticks: 4, tickFormat: "d", tickSize: 0 },
      marks: [
        Plot.ruleY([0], { stroke: token("blu-150") }),
        Plot.barY(data, { x: "vote", y: "n", fill: token("giallo-ink"), ry1: 4 }),
        Plot.tip(
          data,
          Plot.pointerX({
            x: "vote",
            y: "n",
            title: (d: { vote: string; n: number }) =>
              `Voto ${d.vote}\n${d.n} ${d.n === 1 ? "volta" : "volte"} · ${total ? Math.round((d.n / total) * 100) : 0}%`,
            fill: "white",
            stroke: token("blu-150"),
          })
        ),
      ],
    });
  return <PlotBox draw={draw} height={180} label={data.map((d) => `voto ${d.vote}: ${d.n}`).join("; ")} />;
}

function MenuScores({ scores }: { scores: MenuScore[] }) {
  const data = scores.map((s) => ({ ...s, day: new Date(s.date) }));
  const draw = (Plot: Plot, width: number) =>
    Plot.plot({
      ...base(width, 220),
      marginLeft: 28,
      x: {
        type: "time",
        label: null,
        tickSize: 0,
        ticks: Math.max(2, Math.floor(width / 110)),
        inset: 18,
        tickFormat: (d: Date) => d.toLocaleDateString("it-IT", { day: "numeric", month: "short" }).replace(".", ""),
      },
      y: { label: null, grid: true, domain: [1, 10], ticks: [2, 4, 6, 8, 10], tickSize: 0 },
      r: { range: [5, 14] },
      marks: [
        Plot.dot(data, { x: "day", y: "avg", r: "count", fill: token("area-menu"), stroke: "white", strokeWidth: 2 }),
        Plot.tip(
          data,
          Plot.pointer({
            x: "day",
            y: "avg",
            title: (d: (typeof data)[number]) =>
              `${d.name}\n${d.day.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}\nmedia ${String(d.avg).replace(".", ",")} · ${d.count} voti`,
            fill: "white",
            stroke: token("blu-150"),
          })
        ),
      ],
    });
  return <PlotBox draw={draw} height={220} label={scores.map((s) => `${s.name}: media ${s.avg} su ${s.count} voti`).join("; ")} />;
}

export function StatsCharts({ months, ratingDist, menuScores, all }: { months: MonthPoint[]; ratingDist: number[]; menuScores: MenuScore[]; all: boolean }) {
  const hasReviews = ratingDist.some((n) => n > 0);
  const empty = (t: string) => <p className="px-1 py-6 text-center text-grigio">{t}</p>;
  return (
    <>
      <ChartCard title="Cotture per mese" hint={all ? "registrate con «Ho cucinato»" : "nel periodo"} icon={<PotIcon />}>
        {months.some((m) => m.cooks) ? (
          <MonthBars months={months} field="cooks" color="area-ricette" unit={(p) => `${p.cooks} ${p.cooks === 1 ? "cottura" : "cotture"}`} />
        ) : (
          empty("Nessuna cottura registrata in questo periodo.")
        )}
      </ChartCard>
      <ChartCard title="Voti degli ospiti per mese" hint="quanti voti sono arrivati, la media nel fumetto" icon={<TrendingUp />}>
        {months.some((m) => m.reviews) ? (
          <MonthBars
            months={months}
            field="reviews"
            color="giallo-ink"
            unit={(p) => (p.reviews ? `${p.reviews} voti · media ${String(p.avg).replace(".", ",")}` : "nessun voto")}
          />
        ) : (
          empty("Nessun voto in questo periodo.")
        )}
      </ChartCard>
      <ChartCard title="Come votano gli ospiti" hint="quante volte è stato dato ogni voto" icon={<Star />}>
        {hasReviews ? <RatingDistribution dist={ratingDist} /> : empty("Nessun voto in questo periodo.")}
      </ChartCard>
      <ChartCard title="Voto medio per menù" hint="ogni punto è un menù, più grande se ha più voti" icon={<CalendarRange />}>
        {menuScores.length ? <MenuScores scores={menuScores} /> : empty("Nessun menù votato in questo periodo.")}
      </ChartCard>
    </>
  );
}
