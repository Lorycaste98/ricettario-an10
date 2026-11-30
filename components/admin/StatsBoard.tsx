"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BookOpen, CalendarDays, ChefHat, Star, Tags, X } from "lucide-react";
import { clsx } from "clsx";
import { Field, TextInput } from "@/components/ds/Field";
import { Segmented } from "@/components/ds/Controls";
import { Button, IconButton } from "@/components/ds/Button";
import { Modal } from "@/components/ui/Modal";
import { FormError } from "@/components/admin/FormParts";
import { GroceryBagIcon, PotIcon } from "@/components/icons";
import type { StatItem, StatsData } from "@/lib/admin-stats";
import { StatsCharts } from "@/components/admin/StatsCharts";

/**
 * 13.3 · Statistiche (`/admin/statistiche`), rifatte il 30/11/2026: non più un grafico alla volta
 * dietro una tendina ma **classifiche affiancate** che si leggono sul telefono senza nomi tagliati.
 * - in cima il periodo (Mese · 3 mesi · Anno · Tutto + intervallo a mano) e i numeri del periodo;
 * - grafici nel tempo e dei voti (`StatsCharts`, Observable Plot);
 * - classifiche (1 colonna, 2 da 760px di contenitore): Più cucinate, Più apprezzate dagli ospiti,
 *   Ingredienti più usati (× = togli dalle statistiche), Categorie, Tag;
 * - ogni riga: nome (link alla ricetta dove c'è) · valore, sotto una barra sottile in proporzione;
 *   un solo colore per scheda (quello del suo significato), niente legenda: il valore è scritto.
 * Prime 6 righe, «Mostra tutte» per le altre. Dati da `lib/admin-stats.ts` (pagina e API).
 */

type PresetKey = "all" | "month" | "3months" | "year" | "custom";
const PRESETS: { key: Exclude<PresetKey, "custom">; label: string }[] = [
  { key: "month", label: "Mese" },
  { key: "3months", label: "3 mesi" },
  { key: "year", label: "Anno" },
  { key: "all", label: "Tutto" },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function presetRange(p: Exclude<PresetKey, "custom">) {
  const now = new Date();
  if (p === "all") return { from: "", to: "" };
  if (p === "year") return { from: `${now.getFullYear()}-01-01`, to: ymd(now) };
  const d = new Date(now);
  d.setMonth(d.getMonth() - (p === "month" ? 1 : 3));
  return { from: ymd(d), to: ymd(now) };
}

const short = (s: string) => {
  const [y, m, d] = s.split("-");
  return `${Number(d)}/${Number(m)}/${y.slice(2)}`;
};

function periodText(p: { preset: PresetKey; from: string; to: string }) {
  if (p.preset === "custom") {
    if (p.from && p.to) return `dal ${short(p.from)} al ${short(p.to)}`;
    return p.from ? `dal ${short(p.from)}` : `fino al ${short(p.to)}`;
  }
  return { all: "da sempre", month: "nell'ultimo mese", "3months": "negli ultimi 3 mesi", year: "da inizio anno" }[p.preset];
}

const fmt = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-card border border-blu-150 bg-white px-3.5 py-3">
      <p className="text-(length:--fs-meta) text-grigio">{label}</p>
      <p className="tabular text-[1.75rem] leading-tight font-extrabold">{value}</p>
      {sub && <p className="truncate text-[0.8125rem] text-grigio">{sub}</p>}
    </div>
  );
}

const SHOW = 6;

function Ranking({
  title,
  icon,
  hint,
  items,
  bar,
  max,
  empty,
  unit,
  onExclude,
  busy,
}: {
  title: string;
  icon: ReactNode;
  hint: string;
  items: StatItem[];
  /** classe del colore della barra */
  bar: string;
  /** fondo scala fisso (voti: 10), altrimenti il primo della classifica */
  max?: number;
  empty: string;
  unit?: (v: number) => string;
  onExclude?: (name: string) => void;
  busy?: string | null;
}) {
  const [all, setAll] = useState(false);
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  const shown = all ? items : items.slice(0, SHOW);
  return (
    <section className="flex min-w-0 flex-col rounded-card border border-blu-150 bg-white">
      <header className="flex items-start gap-2.5 px-4 pt-3.5 pb-2">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[0.6rem] bg-adm-100 text-adm-900 [&_svg]:size-4">{icon}</span>
        <div className="min-w-0">
          <h2 className="leading-tight font-bold">{title}</h2>
          <p className="text-(length:--fs-meta) text-grigio">{hint}</p>
        </div>
      </header>
      {items.length === 0 ? (
        <p className="px-4 pb-4 text-grigio">{empty}</p>
      ) : (
        <ol className="flex flex-col px-4 pb-2">
          {shown.map((it, i) => (
            <li key={it.name} className="flex items-center gap-2 py-1.5">
              <span className="tabular w-5 shrink-0 text-right text-[0.8125rem] text-grigio">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  {it.color && <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full" style={{ background: it.color }} />}
                  {it.href ? (
                    <Link href={it.href} className="min-w-0 flex-1 truncate font-semibold hover:underline">
                      {it.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-semibold">{it.name}</span>
                  )}
                  {it.note && <span className="shrink-0 text-[0.75rem] text-grigio">{it.note}</span>}
                  <b className="tabular shrink-0">{unit ? unit(it.value) : fmt(it.value)}</b>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blu-100" aria-hidden>
                  <div className={clsx("h-full rounded-full", bar)} style={{ width: `${Math.max(2, (it.value / top) * 100)}%` }} />
                </div>
              </div>
              {onExclude && (
                <IconButton size="row" label={`Togli «${it.name}» dalle statistiche`} onClick={() => onExclude(it.name)} disabled={!!busy}>
                  <X />
                </IconButton>
              )}
            </li>
          ))}
        </ol>
      )}
      {items.length > SHOW && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-auto min-h-11 border-t border-blu-150 px-4 text-left text-[0.875rem] font-semibold text-blu-700 hover:bg-blu-50"
        >
          {all ? "Mostra meno" : `Mostra tutte (${items.length})`}
        </button>
      )}
    </section>
  );
}

export function StatsBoard({ initial }: { initial: StatsData }) {
  const [data, setData] = useState(initial);
  const [period, setPeriod] = useState<{ preset: PresetKey; from: string; to: string }>({ preset: "all", from: "", to: "" });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [excluding, setExcluding] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ from: string; to: string } | null>(null);

  const load = async (from: string, to: string) => {
    setLoading(true);
    setLoadError(false);
    try {
      const q = new URLSearchParams();
      if (from) q.set("from", from);
      if (to) q.set("to", to);
      const res = await fetch(`/api/admin/stats?${q}`);
      if (res.ok) setData(await res.json());
      else setLoadError(true);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const choose = (preset: Exclude<PresetKey, "custom">) => {
    const r = presetRange(preset);
    setPeriod({ preset, ...r });
    void load(r.from, r.to);
  };

  const exclude = async (name: string) => {
    if (excluding) return;
    setExcluding(name);
    try {
      await fetch("/api/admin/ingredients/exclude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      await load(period.from, period.to);
    } finally {
      setExcluding(null);
    }
  };

  const all = period.preset === "all";
  const t = data.totals;

  return (
    <div className="@container flex flex-col gap-(--gap)">
      {/* filtri in una riga sopra tutto */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <Segmented
            label="Periodo"
            value={period.preset}
            onChange={(k) => k !== "custom" && choose(k)}
            options={PRESETS.map((o) => ({ value: o.key as PresetKey, label: o.label }))}
            className="min-w-0 flex-1 @min-[620px]:max-w-md"
          />
          <IconButton label="Scegli le date" size="md" shape="square" active={period.preset === "custom"} onClick={() => setPicker({ from: period.from, to: period.to })}>
            <CalendarDays />
          </IconButton>
        </div>
        <p className="text-(length:--fs-meta) text-grigio" aria-live="polite">
          {loading ? "Aggiorno…" : `Numeri ${periodText(period)}`}
        </p>
      </div>

      {loadError && (
        <FormError action={<Button size="sm" variant="secondary" onClick={() => void load(period.from, period.to)}>Riprova</Button>}>
          Non riesco ad aggiornare le statistiche: quelle sotto potrebbero non essere del periodo scelto.
        </FormError>
      )}

      <div className={clsx("flex flex-col gap-(--gap) transition-opacity", loading && "pointer-events-none opacity-60")}>
        <div className="grid grid-cols-2 gap-2 @min-[760px]:grid-cols-3">
          <Kpi label="Cotture" value={fmt(t.cooks)} sub={all ? "registrate in tutto" : "registrate nel periodo"} />
          <Kpi label="Voti degli ospiti" value={fmt(t.reviews)} sub={t.avg != null ? `media ${fmt(t.avg)}` : "nessuno ancora"} />
          <div className="col-span-2 @min-[760px]:col-span-1">
            <Kpi label={all ? "Ricette" : "Ricette aggiunte"} value={fmt(t.recipes)} sub={all ? "nel ricettario" : "nel periodo"} />
          </div>
        </div>

        <div className="grid items-start gap-(--gap) @min-[760px]:grid-cols-2">
          <StatsCharts months={data.months} ratingDist={data.ratingDist} menuScores={data.menuScores} all={all} />
        </div>

        <div className="grid items-start gap-(--gap) @min-[760px]:grid-cols-2">
          <Ranking
            title="Più cucinate"
            icon={<PotIcon />}
            hint={all ? "volte in tutto" : "volte nel periodo"}
            items={data.topCooked}
            bar="bg-area-ricette"
            empty={all ? "Nessuna cottura registrata." : "Nessuna cottura in questo periodo."}
            unit={(v) => `${v}×`}
          />
          <Ranking
            title="Più apprezzate dagli ospiti"
            icon={<Star />}
            hint="media dei voti, almeno 2 voti"
            items={data.topRated}
            bar="bg-giallo-ink"
            max={10}
            empty="Servono almeno 2 voti su una ricetta."
          />
          <Ranking
            title="Ingredienti più usati"
            icon={<GroceryBagIcon />}
            hint="in quante ricette · × lo toglie dalle statistiche"
            items={data.topIngredients}
            bar="bg-area-ingredienti"
            empty="Nessun ingrediente."
            onExclude={exclude}
            busy={excluding}
          />
          <Ranking title="Categorie" icon={<BookOpen />} hint="ricette per categoria" items={data.topCategories} bar="bg-area-vocabolario" empty="Nessuna categoria usata." />
          <Ranking title="Tag" icon={<Tags />} hint="ricette per tag" items={data.topTags} bar="bg-area-vocabolario" empty="Nessun tag usato." />
          {!all && (
            <p className="flex items-start gap-2 px-1 text-(length:--fs-meta) text-grigio @min-[760px]:col-span-2">
              <ChefHat className="mt-0.5 size-4 shrink-0" aria-hidden />
              Ingredienti, categorie e tag contano le ricette aggiunte nel periodo; cotture e voti quelli avvenuti nel periodo.
            </p>
          )}
        </div>
      </div>

      <Modal open={picker !== null} onClose={() => setPicker(null)} title="Scegli le date" size="sm">
        {picker && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Dal">
                {(p) => <TextInput {...p} type="date" value={picker.from} max={picker.to || undefined} onChange={(e) => setPicker({ ...picker, from: e.target.value })} />}
              </Field>
              <Field label="Al">
                {(p) => <TextInput {...p} type="date" value={picker.to} min={picker.from || undefined} onChange={(e) => setPicker({ ...picker, to: e.target.value })} />}
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPicker(null)}>
                Annulla
              </Button>
              <Button
                disabled={!picker.from && !picker.to}
                onClick={() => {
                  setPeriod({ preset: "custom", ...picker });
                  void load(picker.from, picker.to);
                  setPicker(null);
                }}
              >
                Applica
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
