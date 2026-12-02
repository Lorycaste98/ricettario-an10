"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCheck, ChevronRight, SearchX, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ds/Button";
import { useReviewsSeen } from "@/components/admin/HubNews";
import { useLocalStore } from "@/lib/local-store";
import { DateTicket } from "@/components/menu/DateTicket";
import { An10Logo } from "@/components/brand/An10Logo";
import { ClocheIcon } from "@/components/icons";
import { EmptyState } from "@/components/ds/Feedback";
import { Field, SearchField, Select } from "@/components/ds/Field";
import { Chip, Segmented } from "@/components/ds/Controls";
import { GuestRatingTag, VoteDot } from "@/components/ds/Tag";
import { ActionMenu } from "@/components/ds/ActionMenu";
import { ConfirmModal, Modal } from "@/components/ui/Modal";

/**
 * Pagina Recensioni di Gestione (12.7, 12.8), rifatta il 02/12/2026 dopo la critica di Impeccable
 * (26/40, `.impeccable/critique/`):
 * - **dentro una cena prima i piatti**, dal voto medio più alto («quali piatti sono piaciuti?»),
 *   poi gli ospiti; la data non si ripete su ogni ospite (è nel biglietto della cena);
 * - **controlli leggeri**: ricerca + «Filtri» (foglio dal basso con raggruppamento, ordinamento e i
 *   tre filtri), le scelte attive come chip con ✕; tolto il raggruppamento «Niente» (card una sotto
 *   l'altra) e con lui `ReviewMiniCard`;
 * - **una sola riga di voto** (`VoteRow`): pallino 6.14, ciò che varia in grassetto, commento sotto,
 *   «Elimina» nel «⋯» (prima un cestino rosa per piatto, sempre in vista); la **media** di un ospite
 *   o di un piatto è l'etichetta con la stella (`GuestRatingTag`), il **voto** singolo è il pallino;
 * - eliminazione non riuscita: la conferma resta aperta con l'errore e «Riprova»;
 * - per ricetta o per data i gruppi con 1–2 voti partono aperti; larghezza limitata su iPad e PC.
 */

export interface AdminReview {
  id: number;
  nickname: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  recipe: { id: number; name: string; quick: boolean; photo: string | null };
  /** Menù d'origine; null = recensione storica senza menù */
  menu: { id: number; name: string; date: string | null } | null;
}

type GroupBy = "menu" | "recipe" | "date";
type SortBy = "recent" | "avg";

const NO_MENU = "__none__"; // chiave gruppo/opzione per le recensioni senza menù (storiche)

// Giorno locale YYYY-MM-DD (le card sono client-side: coerente con ciò che vede l'admin)
function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" }).replace(".", "");
}

function avgOf(reviews: AdminReview[]): number {
  return reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
}

interface Group {
  key: string;
  title: string;
  href: string | null;
  kind: GroupBy;
  reviews: AdminReview[];
  /** data della cena (menù) o del giorno (data); foto della ricetta */
  date: string | null;
  photo: string | null;
}

function buildGroups(reviews: AdminReview[], groupBy: GroupBy, sortBy: SortBy): Group[] {
  const map = new Map<string, Group>();
  for (const r of reviews) {
    let key: string, title: string, href: string | null;
    let date: string | null = null,
      photo: string | null = null;
    if (groupBy === "recipe") {
      key = `r${r.recipe.id}`;
      title = r.recipe.name;
      href = r.recipe.quick ? null : `/ricette/${r.recipe.id}`;
      photo = r.recipe.photo;
    } else if (groupBy === "menu") {
      key = r.menu ? `m${r.menu.id}` : NO_MENU;
      title = r.menu ? r.menu.name : "Senza menù";
      href = r.menu ? `/menu/${r.menu.id}` : null;
      date = r.menu?.date ?? null;
    } else {
      key = dayKey(r.createdAt);
      title = dayLabel(r.createdAt);
      href = null;
      date = r.createdAt;
    }
    let g = map.get(key);
    if (!g) {
      g = { key, title, href, kind: groupBy, reviews: [], date, photo };
      map.set(key, g);
    }
    g.reviews.push(r);
  }
  // per data: il foglietto dice già il giorno, il titolo dice quali cene
  if (groupBy === "date")
    for (const g of map.values()) g.title = [...new Set(g.reviews.map((r) => r.menu?.name ?? "Senza menù"))].join(" · ");
  const recent = (a: Group, b: Group) => new Date(b.reviews[0].createdAt).getTime() - new Date(a.reviews[0].createdAt).getTime();
  return Array.from(map.values()).sort(sortBy === "avg" ? (a, b) => avgOf(b.reviews) - avgOf(a.reviews) || b.reviews.length - a.reviews.length || recent(a, b) : recent);
}

const GROUP_KEY = "ricettario:reviews-group-by";
// «none» (raggruppamento tolto il 02/12/2026) torna «menu»
const parseGroupBy = (raw: string): GroupBy => {
  const v: unknown = JSON.parse(raw);
  return v === "recipe" || v === "date" ? v : "menu";
};

const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "menu", label: "Menù" },
  { value: "recipe", label: "Ricetta" },
  { value: "date", label: "Data" },
];
const GROUP_CHIP: Record<GroupBy, string> = { menu: "Per menù", recipe: "Per ricetta", date: "Per data" };

type Option = { value: string; label: string; count: number };

export function ReviewsBrowser({
  reviews: allReviews,
  focus = { menu: null, guest: null, fresh: false },
}: {
  reviews: AdminReview[];
  /** arrivo dall'hub: ospite di un menù da aprire, oppure voti nuovi in evidenza */
  focus?: { menu: string | null; guest: string | null; fresh: boolean };
}) {
  const { isNew, markSeen, seen, mounted } = useReviewsSeen();
  const [reviews, setReviews] = useState(allReviews);
  const [search, setSearch] = useState("");
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>("recent");
  const [sheetOpen, setSheetOpen] = useState(false);
  // raggruppamento ricordato sul dispositivo; arrivando dall'hub su un ospite vale «Menù» finché
  // non lo cambi tu in questa visita
  const [savedGroupBy, saveGroupBy] = useLocalStore<GroupBy>(GROUP_KEY, "menu", parseGroupBy);
  const [pickedNow, setPickedNow] = useState(false);
  const groupBy: GroupBy = focus.menu && !pickedNow ? "menu" : savedGroupBy;
  const setGroupBy = (g: GroupBy) => {
    setPickedNow(true);
    saveGroupBy(g);
  };
  // gruppi aperti all'arrivo (vedi openByDefault); `toggled` = quelli cambiati a mano
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Opzioni dei filtri, derivate dalla lista completa (con conteggi)
  const { recipeOptions, menuOptions, dateOptions } = useMemo(() => {
    const recipes = new Map<string, Option>();
    const menus = new Map<string, Option & { when: number }>();
    const dates = new Map<string, Option & { when: number }>();
    for (const r of reviews) {
      const rk = String(r.recipe.id);
      recipes.set(rk, { value: rk, label: r.recipe.name, count: (recipes.get(rk)?.count ?? 0) + 1 });
      const mk = r.menu ? String(r.menu.id) : NO_MENU;
      menus.set(mk, {
        value: mk,
        label: r.menu ? r.menu.name : "Senza menù",
        count: (menus.get(mk)?.count ?? 0) + 1,
        when: r.menu?.date ? new Date(r.menu.date).getTime() : 0,
      });
      const dk = dayKey(r.createdAt);
      dates.set(dk, { value: dk, label: dayLabel(r.createdAt), count: (dates.get(dk)?.count ?? 0) + 1, when: new Date(r.createdAt).getTime() });
    }
    const newest = (a: { when: number }, b: { when: number }) => b.when - a.when;
    return {
      recipeOptions: Array.from(recipes.values()).sort((a, b) => a.label.localeCompare(b.label, "it")),
      // i menù come i gruppi: dal più recente (prima erano in ordine alfabetico)
      menuOptions: Array.from(menus.values()).sort(newest),
      dateOptions: Array.from(dates.values()).sort(newest),
    };
  }, [reviews]);

  const q = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      reviews.filter((r) => {
        if (recipeId && String(r.recipe.id) !== recipeId) return false;
        if (menuId && (r.menu ? String(r.menu.id) : NO_MENU) !== menuId) return false;
        if (dateFilter && dayKey(r.createdAt) !== dateFilter) return false;
        if (q) {
          const hay = `${r.nickname} ${r.comment ?? ""} ${r.recipe.name} ${r.menu?.name ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    [reviews, recipeId, menuId, dateFilter, q]
  );

  const groups = useMemo(() => buildGroups(filtered, groupBy, sortBy), [filtered, groupBy, sortBy]);
  const freshCount = reviews.filter((r) => isNew(r.createdAt)).length;
  const focusKey = groupBy === "menu" && focus.menu ? (focus.menu === "senza" ? NO_MENU : `m${focus.menu}`) : null;
  // aperti all'arrivo: il menù dell'ospite cercato, o i gruppi con voti nuovi; altrimenti il più
  // recente e, per ricetta o per data, quelli con 1–2 voti (aprirli uno per uno era solo fatica)
  const openByDefault = (g: Group, gi: number) =>
    focusKey
      ? g.key === focusKey
      : focus.fresh && freshCount > 0
        ? g.reviews.some((r) => isNew(r.createdAt))
        : gi === 0 || (groupBy !== "menu" && g.reviews.length <= 2);
  const hasFilters = !!(q || recipeId || menuId || dateFilter);
  const nonDefault = hasFilters || groupBy !== "menu" || sortBy !== "recent";
  const activeCount = [recipeId, menuId, dateFilter].filter(Boolean).length + (groupBy !== "menu" ? 1 : 0) + (sortBy !== "recent" ? 1 : 0);

  const deleteReview = async (id: number) => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/reviews/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setConfirmId(null);
    } catch {
      setDeleteError("Non sono riuscito a eliminarla. Controlla la connessione e riprova.");
    } finally {
      setDeleting(false);
    }
  };

  const toggle = (key: string) =>
    setToggled((c) => {
      const next = new Set(c);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const resetAll = () => {
    setSearch("");
    setRecipeId(null);
    setMenuId(null);
    setDateFilter(null);
    setSortBy("recent");
    if (groupBy !== "menu") setGroupBy("menu");
  };
  const labelOf = (opts: Option[], v: string | null) => opts.find((o) => o.value === v)?.label ?? "";
  const askDelete = (id: number) => {
    setDeleteError(null);
    setConfirmId(id);
  };

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {/* 12.7 · ricerca + «Filtri» (foglio dal basso, come la libreria ricette) */}
      <div className="flex items-center gap-2">
        <SearchField
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cerca piatto o ospite"
          aria-label="Cerca nelle recensioni"
          className="min-w-0 flex-1"
        />
        <Button variant="secondary" icon={<SlidersHorizontal />} onClick={() => setSheetOpen(true)} aria-label={activeCount ? `Filtri, ${activeCount} attivi` : "Filtri"}>
          Filtri{activeCount ? ` · ${activeCount}` : ""}
        </Button>
      </div>

      {/* scelte attive: ognuna si toglie con la ✕ */}
      {nonDefault && (
        <div className="flex flex-wrap items-center gap-1.5">
          {groupBy !== "menu" && (
            <Chip active onRemove={() => setGroupBy("menu")} removeLabel="Torna a raggruppare per menù">
              {GROUP_CHIP[groupBy]}
            </Chip>
          )}
          {sortBy !== "recent" && (
            <Chip active onRemove={() => setSortBy("recent")} removeLabel="Torna ai più recenti">
              Voto più alto
            </Chip>
          )}
          {recipeId && (
            <Chip active onRemove={() => setRecipeId(null)} removeLabel="Togli il filtro ricetta" className="max-w-full">
              <span className="truncate">{labelOf(recipeOptions, recipeId)}</span>
            </Chip>
          )}
          {menuId && (
            <Chip active onRemove={() => setMenuId(null)} removeLabel="Togli il filtro menù" className="max-w-full">
              <span className="truncate">{labelOf(menuOptions, menuId)}</span>
            </Chip>
          )}
          {dateFilter && (
            <Chip active onRemove={() => setDateFilter(null)} removeLabel="Togli il filtro data">
              {labelOf(dateOptions, dateFilter)}
            </Chip>
          )}
          <Button variant="ghost" size="sm" onClick={resetAll}>
            Togli tutti
          </Button>
        </div>
      )}

      {/* voti nuovi su questo dispositivo: restano in evidenza finché non li segni come letti */}
      {mounted && freshCount > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-card border border-blu-150 bg-white px-3.5 py-2.5">
          <span className="size-2 shrink-0 rounded-full bg-blu-600" aria-hidden />
          <p className="min-w-0 flex-1">
            <b>{freshCount === 1 ? "1 voto nuovo" : `${freshCount} voti nuovi`}</b>{" "}
            <span className="text-grigio">
              {seen ? `dal ${new Date(seen).toLocaleDateString("it-IT", { day: "numeric", month: "long" })}` : "negli ultimi 7 giorni"}
            </span>
          </p>
          <Button variant="secondary" size="sm" icon={<CheckCheck />} onClick={markSeen}>
            Segna come letti
          </Button>
        </div>
      )}

      {/* il totale c'è già nella testata: qui solo quando i filtri lo cambiano */}
      {hasFilters && (
        <p className="text-(length:--fs-meta) text-grigio">
          {filtered.length} recension{filtered.length === 1 ? "e" : "i"} con questi filtri
        </p>
      )}

      {groups.length === 0 ? (
        <EmptyState icon={<SearchX />} title="Nessuna recensione con questi filtri" action={<Button variant="secondary" onClick={resetAll}>Togli i filtri</Button>}>
          Prova a togliere un filtro o a cercare un altro nome.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-2.5">
          {groups.map((g, gi) => {
            const isCollapsed = openByDefault(g, gi) === toggled.has(`${groupBy}:${g.key}`);
            return (
              // 12.8 · gruppo apribile: tutta la testata apre e chiude (il bottone si allarga con
              // ::after); il link alla pagina è un piccolo «Apri ›» nella riga di riepilogo
              <section key={g.key} className="overflow-hidden rounded-card border border-blu-150 bg-white">
                <div className="relative flex min-h-15 items-center gap-3 py-2.5 pr-3.5 pl-2.5 hover:bg-blu-50">
                  <ChevronRight className={`size-4 shrink-0 text-grigio transition-transform ${isCollapsed ? "" : "rotate-90"}`} aria-hidden />
                  <GroupBadge g={g} />
                  <span className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggle(`${groupBy}:${g.key}`)}
                      aria-expanded={!isCollapsed}
                      className="line-clamp-2 w-full text-left text-(length:--fs-sec) leading-tight font-bold text-balance after:absolute after:inset-0 after:content-['']"
                    >
                      {g.title}
                    </button>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-(length:--fs-meta) text-grigio">
                      {groupSummary(g)}
                      {g.href && (
                        <Link
                          href={g.href}
                          className="relative z-10 -my-1 inline-flex items-center rounded-[0.4rem] px-1 py-1 font-semibold text-blu-700 hover:bg-blu-100"
                        >
                          {g.kind === "menu" ? "Apri il menù" : "Apri la ricetta"}
                          <ChevronRight className="size-3.5" aria-hidden />
                        </Link>
                      )}
                    </span>
                  </span>
                  <GuestRatingTag value={avgOf(g.reviews)} />
                </div>
                {!isCollapsed &&
                  (g.kind === "menu" ? (
                    <MenuBody reviews={g.reviews} onDelete={askDelete} isNew={isNew} focusGuest={g.key === focusKey ? focus.guest : null} />
                  ) : (
                    <ul className="divide-y divide-adm-150 border-t border-blu-150 bg-adm-50 pl-9">
                      {g.reviews.map((r) => (
                        <VoteRow
                          key={r.id}
                          review={r}
                          fresh={isNew(r.createdAt)}
                          onDelete={askDelete}
                          // ciò che varia nel gruppo in grassetto: per ricetta l'ospite, per data il piatto
                          lead={g.kind === "recipe" ? r.nickname : r.recipe.name}
                          meta={g.kind === "recipe" ? `${r.menu?.name ?? "Senza menù"} · ${shortDay(r.createdAt)}` : `${r.nickname} · ${r.menu?.name ?? "Senza menù"}`}
                          href={g.kind === "date" && !r.recipe.quick ? `/ricette/${r.recipe.id}` : null}
                        />
                      ))}
                    </ul>
                  ))}
              </section>
            );
          })}
        </div>
      )}

      {/* foglio dei filtri: raggruppamento, ordinamento, ricetta, menù, data */}
      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filtri"
        variant="sheet"
        footer={
          <div className="flex items-center gap-2.5">
            {nonDefault && (
              <Button variant="ghost" onClick={resetAll}>
                Togli tutti
              </Button>
            )}
            <Button className="flex-1" onClick={() => setSheetOpen(false)}>
              Mostra {filtered.length} recension{filtered.length === 1 ? "e" : "i"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <SheetRow label="Raggruppa per">
            <Segmented<GroupBy> label="Raggruppa per" value={groupBy} onChange={setGroupBy} options={GROUP_OPTIONS} className="w-full" />
          </SheetRow>
          <SheetRow label="Ordina">
            <Segmented<SortBy>
              label="Ordina"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: "recent", label: "Più recenti" },
                { value: "avg", label: "Voto più alto" },
              ]}
              className="w-full"
            />
          </SheetRow>
          <FilterSelect label="Ricetta" all="Tutte le ricette" options={recipeOptions} value={recipeId} onChange={setRecipeId} />
          <FilterSelect label="Menù" all="Tutti i menù" options={menuOptions} value={menuId} onChange={setMenuId} />
          <FilterSelect label="Data" all="Tutte le date" options={dateOptions} value={dateFilter} onChange={setDateFilter} />
        </div>
      </Modal>

      <ConfirmModal
        open={confirmId !== null}
        onClose={() => setConfirmId(null)}
        onConfirm={() => confirmId !== null && deleteReview(confirmId)}
        title="Eliminare il voto?"
        message="Sparisce anche dalla media della ricetta e del menù. L'azione è irreversibile."
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
}

function SheetRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.8125rem] font-semibold text-grigio">{label}</span>
      {children}
    </div>
  );
}

/** Filtro del foglio: tendina nativa (dentro il foglio una tendina in portale finirebbe sotto) */
function FilterSelect({
  label,
  all,
  options,
  value,
  onChange,
}: {
  label: string;
  all: string;
  options: Option[];
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  return (
    <Field label={label}>
      {(p) => (
        <Select {...p} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">{all}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({o.count})
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/**
 * Segno del gruppo che dice qualcosa (critica Impeccable, 1/12/2026): menù = biglietto del
 * calendario 8.12 con la data della cena, ricetta = piatto tondo con la foto (o il «10»), data =
 * foglietto col giorno e il mese. Il biglietto è a 18px di base: le sue righe piccole (0,62em)
 * restano sopra gli 11px (a 13px erano 8px, segnalato dal rilevatore).
 */
function GroupBadge({ g }: { g: Group }) {
  if (g.kind === "menu") {
    if (g.key === NO_MENU)
      return (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[0.65rem] border border-dashed border-blu-200 text-grigio">
          <ClocheIcon className="size-5" aria-hidden />
        </span>
      );
    return <DateTicket date={g.date} className="w-12 shrink-0 text-[1.125rem]" />;
  }
  if (g.kind === "recipe")
    return (
      <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-blu-100 text-blu-600 shadow-[0_2px_6px_-2px_oklch(25%_0.038_228/.35)]">
        {g.photo ? <Image src={g.photo} alt="" fill sizes="44px" className="object-cover" /> : <An10Logo variant="simbolo" title="" className="size-5" />}
      </span>
    );
  if (g.date) {
    const d = new Date(g.date);
    return (
      <span className="tabular flex w-11 shrink-0 flex-col items-center rounded-[0.65rem] bg-adm-100 py-1 leading-none text-adm-900">
        <span className="text-[1.0625rem] font-extrabold">{d.getDate()}</span>
        <span className="mt-0.5 text-[0.75rem] font-semibold">{d.toLocaleDateString("it-IT", { month: "short" }).replace(".", "")}</span>
      </span>
    );
  }
  return null;
}

/** Riga sotto il titolo del gruppo: quanti ospiti (per menù), quanti voti, quando */
function groupSummary(g: Group): string {
  const n = g.reviews.length;
  const votes = `${n} ${n === 1 ? "voto" : "voti"}`;
  if (g.kind === "menu") {
    const guests = new Set(g.reviews.map((r) => r.nickname)).size;
    return `${guests} ${guests === 1 ? "ospite" : "ospiti"} · ${votes}`;
  }
  if (g.kind === "recipe") return `${votes} · ultimo ${shortDay(g.reviews[0].createdAt)}`;
  return votes;
}

/**
 * Riga di un voto, **una sola grammatica** per tutta la pagina (02/12/2026): pallino 6.14 (il 10 ha
 * l'oro pieno), `lead` in grassetto (ciò che varia: piatto o ospite), `meta` sotto, commento intero
 * sotto ancora; «Elimina il voto» nel «⋯» (3.14), con conferma.
 */
function VoteRow({
  review: r,
  lead,
  meta,
  href,
  fresh,
  onDelete,
}: {
  review: AdminReview;
  lead: string;
  meta?: string;
  href?: string | null;
  fresh: boolean;
  onDelete: (id: number) => void;
}) {
  const comment = r.comment?.trim();
  return (
    <li className="flex items-start gap-3 py-2.5 pr-2">
      <VoteDot rating={r.rating} className="mt-0.5 size-8 text-(length:--fs-ctl)" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {href ? (
            <Link href={href} className="min-w-0 truncate font-semibold hover:underline">
              {lead}
            </Link>
          ) : (
            <span className="min-w-0 truncate font-semibold">{lead}</span>
          )}
          {fresh && (
            <>
              <span className="size-2 shrink-0 rounded-full bg-blu-600" aria-hidden />
              <span className="sr-only">nuovo</span>
            </>
          )}
        </span>
        {meta && <span className="block truncate text-(length:--fs-meta) text-grigio">{meta}</span>}
        {comment && <span className="mt-1 block text-(length:--fs-ctl) whitespace-pre-wrap text-blu-950">«{comment}»</span>}
      </span>
      <ActionMenu
        label={`Azioni sul voto di ${r.nickname} a ${r.recipe.name}`}
        items={[{ label: "Elimina il voto", icon: <Trash2 />, tone: "danger", onSelect: () => onDelete(r.id) }]}
      />
    </li>
  );
}

/**
 * Dentro una cena: **prima i piatti** dal voto medio più alto (la domanda del mattino dopo), poi
 * **un ospite per riga** («Ospite 1 · 4 voti · 2 commenti» con la media a stella), che toccato
 * mostra i suoi voti con la stessa riga `VoteRow`.
 */
function MenuBody({
  reviews,
  onDelete,
  isNew,
  focusGuest,
}: {
  reviews: AdminReview[];
  onDelete: (id: number) => void;
  isNew: (iso: string) => boolean;
  /** ospite da aprire e portare in vista (arrivo dall'hub) */
  focusGuest: string | null;
}) {
  const [open, setOpen] = useState<string | null>(focusGuest);
  const focusRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focusGuest) focusRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusGuest]);

  const dishes = new Map<number, { name: string; reviews: AdminReview[] }>();
  for (const r of reviews) {
    const d = dishes.get(r.recipe.id) ?? { name: r.recipe.name, reviews: [] };
    d.reviews.push(r);
    dishes.set(r.recipe.id, d);
  }
  const ranking = [...dishes.values()].sort((a, b) => avgOf(b.reviews) - avgOf(a.reviews) || b.reviews.length - a.reviews.length);
  const guests = new Map<string, AdminReview[]>();
  for (const r of reviews) guests.set(r.nickname, [...(guests.get(r.nickname) ?? []), r]);
  const caption = "px-3.5 pt-3 pb-1.5 pl-9 text-(length:--fs-meta) font-semibold text-grigio";

  return (
    <div className="border-t border-blu-150 bg-adm-50">
      {ranking.length > 1 && guests.size > 1 && (
        <>
          <p className={caption}>Piatti, dal voto medio più alto</p>
          <ol className="mr-3.5 mb-1 ml-9 divide-y divide-blu-150 rounded-[0.75rem] border border-blu-150 bg-white">
            {ranking.map((d) => (
              <li key={d.name} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                <span className="min-w-0 flex-1 font-medium text-pretty">{d.name}</span>
                <span className="shrink-0 text-(length:--fs-meta) text-grigio">
                  {d.reviews.length} {d.reviews.length === 1 ? "voto" : "voti"}
                </span>
                <GuestRatingTag value={avgOf(d.reviews)} />
              </li>
            ))}
          </ol>
          <p className={caption}>Ospiti</p>
        </>
      )}
      <ul className="divide-y divide-adm-150">
        {[...guests.entries()].map(([name, rs]) => {
          const isOpen = open === name;
          const comments = rs.filter((r) => r.comment?.trim()).length;
          const fresh = rs.some((r) => isNew(r.createdAt));
          return (
            <li key={name} ref={name === focusGuest ? focusRef : undefined} className={name === focusGuest ? "bg-blu-100" : undefined}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : name)}
                aria-expanded={isOpen}
                className="flex min-h-12 w-full items-center gap-3 py-2 pr-3.5 pl-9 text-left hover:bg-adm-100"
              >
                <ChevronRight className={`size-4 shrink-0 text-grigio transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-semibold">{name}</span>
                    {fresh && (
                      <>
                        <span className="size-2 shrink-0 rounded-full bg-blu-600" aria-hidden />
                        <span className="sr-only">voti nuovi</span>
                      </>
                    )}
                  </span>
                  <span className="block text-(length:--fs-meta) text-grigio">
                    {rs.length} {rs.length === 1 ? "voto" : "voti"}
                    {comments > 0 && ` · ${comments} ${comments === 1 ? "commento" : "commenti"}`}
                  </span>
                </span>
                <GuestRatingTag value={avgOf(rs)} />
              </button>
              {isOpen && (
                <ul className="mr-3.5 mb-2.5 ml-16 divide-y divide-blu-150 rounded-[0.75rem] border border-blu-150 bg-white pl-3">
                  {rs.map((r) => (
                    <VoteRow
                      key={r.id}
                      review={r}
                      lead={r.recipe.name}
                      href={r.recipe.quick ? null : `/ricette/${r.recipe.id}`}
                      fresh={isNew(r.createdAt)}
                      onDelete={onDelete}
                    />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
