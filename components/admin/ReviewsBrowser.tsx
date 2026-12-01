"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCheck, ChevronRight, MessageSquareText, NotebookPen, SearchX, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ds/Button";
import { useReviewsSeen } from "@/components/admin/HubNews";
import { useLocalStore } from "@/lib/local-store";
import { DateTicket } from "@/components/menu/DateTicket";
import { An10Logo } from "@/components/brand/An10Logo";
import Image from "next/image";
import { EmptyState } from "@/components/ds/Feedback";
import { SearchableSelect, type SelectOption } from "@/components/ui/SearchableSelect";
import { SearchField } from "@/components/ds/Field";
import { Segmented } from "@/components/ds/Controls";
import { GuestRatingTag } from "@/components/ds/Tag";
import { ConfirmModal } from "@/components/ui/Modal";
import { ReviewMiniCard, type AdminReview } from "@/components/admin/ReviewMiniCard";

type GroupBy = "recipe" | "menu" | "date" | "none";

const NO_MENU = "__none__"; // chiave gruppo/opzione per le note personali (menu null)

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
  /** Icona del tipo di gruppo. */
  kind: GroupBy;
  reviews: AdminReview[];
  /** data della cena (menù) o del giorno (data); foto della ricetta */
  date: string | null;
  photo: string | null;
}

function buildGroups(reviews: AdminReview[], groupBy: GroupBy): Group[] {
  if (groupBy === "none") {
    return reviews.length ? [{ key: "all", title: "", href: null, kind: "none", reviews, date: null, photo: null }] : [];
  }
  const map = new Map<string, Group>();
  for (const r of reviews) {
    let key: string, title: string, href: string | null, kind: GroupBy;
    let date: string | null = null,
      photo: string | null = null;
    if (groupBy === "recipe") {
      key = `r${r.recipe.id}`;
      title = r.recipe.name;
      href = r.recipe.quick ? null : `/ricette/${r.recipe.id}`;
      kind = "recipe";
      photo = r.recipe.photo;
    } else if (groupBy === "menu") {
      key = r.menu ? `m${r.menu.id}` : NO_MENU;
      title = r.menu ? r.menu.name : "Senza menù";
      href = r.menu ? `/menu/${r.menu.id}` : null;
      kind = "menu";
      date = r.menu?.date ?? null;
    } else {
      key = dayKey(r.createdAt);
      title = dayLabel(r.createdAt);
      href = null;
      kind = "date";
      date = r.createdAt;
    }
    let g = map.get(key);
    if (!g) {
      g = { key, title, href, kind, reviews: [], date, photo };
      map.set(key, g);
    }
    g.reviews.push(r);
  }
  // per data: il foglietto dice già il giorno, il titolo dice quali cene
  if (groupBy === "date")
    for (const g of map.values()) {
      const menus = [...new Set(g.reviews.map((r) => r.menu?.name ?? "Senza menù"))];
      g.title = menus.join(" · ");
    }
  // Ordina i gruppi per recensione più recente (le review dentro sono già desc)
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.reviews[0].createdAt).getTime() - new Date(a.reviews[0].createdAt).getTime()
  );
}

const GROUP_KEY = "ricettario:reviews-group-by";
const parseGroupBy = (raw: string): GroupBy => {
  const v: unknown = JSON.parse(raw);
  return v === "menu" || v === "recipe" || v === "date" || v === "none" ? v : "menu";
};

const GROUP_LABELS: { key: GroupBy; label: string }[] = [
  { key: "menu", label: "Menù" },
  { key: "recipe", label: "Ricetta" },
  { key: "date", label: "Data" },
  { key: "none", label: "Niente" },
];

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
  // raggruppamento ricordato sul dispositivo; arrivando dall'hub su un ospite vale «Menù» finché
  // non lo cambi tu in questa visita
  const [savedGroupBy, saveGroupBy] = useLocalStore<GroupBy>(GROUP_KEY, "menu", parseGroupBy);
  const [pickedNow, setPickedNow] = useState(false);
  const groupBy: GroupBy = focus.menu && !pickedNow ? "menu" : savedGroupBy;
  const setGroupBy = (g: GroupBy) => {
    setPickedNow(true);
    saveGroupBy(g);
  };
  // gruppi: il primo (il più recente) parte aperto, gli altri chiusi; `toggled` = quelli cambiati a mano
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Opzioni dei filtri, derivate dalla lista completa (con conteggi)
  const { recipeOptions, menuOptions, dateOptions } = useMemo(() => {
    const recipes = new Map<string, SelectOption>();
    const menus = new Map<string, SelectOption>();
    const dates = new Map<string, { label: string; count: number; iso: string }>();
    for (const r of reviews) {
      const rk = String(r.recipe.id);
      recipes.set(rk, { value: rk, label: r.recipe.name, count: (recipes.get(rk)?.count ?? 0) + 1 });
      const mk = r.menu ? String(r.menu.id) : NO_MENU;
      const mlabel = r.menu ? r.menu.name : "Senza menù";
      menus.set(mk, { value: mk, label: mlabel, count: (menus.get(mk)?.count ?? 0) + 1 });
      const dk = dayKey(r.createdAt);
      const prev = dates.get(dk);
      dates.set(dk, { label: dayLabel(r.createdAt), count: (prev?.count ?? 0) + 1, iso: r.createdAt });
    }
    const byLabel = (a: SelectOption, b: SelectOption) => a.label.localeCompare(b.label, "it");
    return {
      recipeOptions: Array.from(recipes.values()).sort(byLabel),
      menuOptions: Array.from(menus.values()).sort(byLabel),
      dateOptions: Array.from(dates.entries())
        .sort((a, b) => new Date(b[1].iso).getTime() - new Date(a[1].iso).getTime())
        .map(([value, d]): SelectOption => ({ value, label: d.label, count: d.count })),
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

  const groups = useMemo(() => buildGroups(filtered, groupBy), [filtered, groupBy]);
  const freshCount = reviews.filter((r) => isNew(r.createdAt)).length;
  const focusKey = groupBy === "menu" && focus.menu ? (focus.menu === "senza" ? NO_MENU : `m${focus.menu}`) : null;
  // aperto all'arrivo: il menù dell'ospite cercato, o i gruppi con voti nuovi, altrimenti il più recente
  const openByDefault = (g: Group, gi: number) =>
    focusKey ? g.key === focusKey : focus.fresh && freshCount > 0 ? g.reviews.some((r) => isNew(r.createdAt)) : gi === 0;
  const hasFilters = !!(q || recipeId || menuId || dateFilter);

  const deleteReview = async (id: number) => {
    setDeleting(true);
    const res = await fetch(`/api/reviews/${id}`, { method: "DELETE" });
    if (res.ok) setReviews((prev) => prev.filter((r) => r.id !== id));
    setDeleting(false);
    setConfirmId(null);
  };

  const toggle = (key: string) =>
    setToggled((c) => {
      const next = new Set(c);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const resetFilters = () => {
    setSearch("");
    setRecipeId(null);
    setMenuId(null);
    setDateFilter(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* 12.7 · filtri */}
      <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cerca testo o autore" aria-label="Cerca nelle recensioni" />
      <div className="flex flex-wrap items-center gap-1.5">
        <SearchableSelect label="Ricetta" options={recipeOptions} value={recipeId} onChange={setRecipeId} placeholder="Tutte le ricette" searchPlaceholder="Cerca ricetta…" />
        <SearchableSelect label="Menù" options={menuOptions} value={menuId} onChange={setMenuId} placeholder="Tutti i menù" searchPlaceholder="Cerca menù…" />
        <SearchableSelect label="Data" options={dateOptions} value={dateFilter} onChange={setDateFilter} placeholder="Tutte le date" searchPlaceholder="Cerca data…" />
        {hasFilters && (
          <button type="button" onClick={resetFilters} className="ml-auto rounded-[0.5rem] px-2 py-1 text-(length:--fs-ctl) font-semibold text-blu-600 hover:bg-blu-100">
            Azzera filtri
          </button>
        )}
      </div>
      {/* sotto i 620px l'etichetta sta sopra e le quattro scelte prendono tutta la riga */}
      <div className="flex flex-col gap-1.5 @min-[620px]:flex-row @min-[620px]:items-center @min-[620px]:gap-3">
        <span className="text-[0.8125rem] font-semibold text-grigio">Raggruppa per</span>
        <Segmented<GroupBy>
          label="Raggruppa per"
          value={groupBy}
          onChange={setGroupBy}
          options={GROUP_LABELS.map((g) => ({ value: g.key, label: g.label }))}
          className="w-full min-w-0 @min-[620px]:w-auto @min-[620px]:max-w-md @min-[620px]:flex-1"
        />
      </div>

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

      <p className="text-(length:--fs-meta) text-grigio">
        {filtered.length} recension{filtered.length === 1 ? "e" : "i"}
        {hasFilters ? " con questi filtri" : ""}
      </p>

      {groups.length === 0 ? (
        <EmptyState icon={<SearchX />} title="Nessuna recensione con questi filtri">
          Prova a togliere un filtro o a cercare un altro nome.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-2.5">
          {groups.map((g, gi) => {
            const isCollapsed = openByDefault(g, gi) === toggled.has(`${groupBy}:${g.key}`);
            const grid = (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2.5">
                {g.reviews.map((r) => (
                  <ReviewMiniCard
                    key={r.id}
                    review={r}
                    showRecipe={groupBy !== "recipe"}
                    showMenu={groupBy !== "menu"}
                    fresh={isNew(r.createdAt)}
                    onDelete={() => setConfirmId(r.id)}
                  />
                ))}
              </div>
            );
            if (groupBy === "none") return <div key={g.key}>{grid}</div>;
            return (
              // 12.8 · gruppo apribile
              // primo livello = ciò che si è scelto in «Raggruppa per»: quadratino del colore di area,
              // titolo grande e riga di riepilogo; ospiti e piatti scendono a cascata sotto
              <section key={g.key} className="overflow-hidden rounded-card border border-blu-150 bg-white">
                {/* tutta la testata apre e chiude (il bottone si allarga con ::after); il link alla
                    pagina del menù o della ricetta è un «Apri ›» piccolo sopra, nella riga di riepilogo */}
                <div className="relative flex min-h-15 items-center gap-3 py-2.5 pr-3.5 pl-2.5 hover:bg-blu-50">
                  <ChevronRight className={`size-4 shrink-0 text-grigio transition-transform ${isCollapsed ? "" : "rotate-90"}`} aria-hidden />
                  <GroupBadge g={g} />
                  <span className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggle(`${groupBy}:${g.key}`)}
                      aria-expanded={!isCollapsed}
                      className="line-clamp-2 w-full text-left text-(length:--fs-sec) leading-tight font-bold text-pretty after:absolute after:inset-0 after:content-['']"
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
                  (groupBy === "menu" ? (
                    <GuestRows reviews={g.reviews} onDelete={setConfirmId} isNew={isNew} focusGuest={g.key === focusKey ? focus.guest : null} />
                  ) : (
                    <VoteRows reviews={g.reviews} kind={g.kind} onDelete={setConfirmId} isNew={isNew} />
                  ))}
              </section>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={confirmId !== null}
        onClose={() => setConfirmId(null)}
        onConfirm={() => confirmId !== null && deleteReview(confirmId)}
        title="Eliminare la recensione?"
        message="Sparisce anche dalla media della ricetta e del menù. L'azione è irreversibile."
        loading={deleting}
      />
    </div>
  );
}

/**
 * Segno del gruppo che dice qualcosa (critica Impeccable, 1/12/2026: un'icona uguale su ogni riga
 * era solo decorazione): menù = biglietto del calendario 8.12 con la data della cena, ricetta =
 * piatto tondo con la foto (o il «10»), data = foglietto col giorno e il mese.
 */
function GroupBadge({ g }: { g: Group }) {
  if (g.kind === "menu") {
    if (g.key === NO_MENU)
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[0.65rem] bg-adm-100 text-adm-900">
          <NotebookPen className="size-[1.1rem]" aria-hidden />
        </span>
      );
    return <DateTicket date={g.date} className="w-10 shrink-0 text-[0.8125rem]" />;
  }
  if (g.kind === "recipe")
    return (
      <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-blu-100 text-blu-600 shadow-[0_2px_6px_-2px_oklch(25%_0.038_228/.35)]">
        {g.photo ? <Image src={g.photo} alt="" fill sizes="40px" className="object-cover" /> : <An10Logo variant="simbolo" title="" className="size-5" />}
      </span>
    );
  if (g.kind === "date" && g.date) {
    const d = new Date(g.date);
    return (
      <span className="tabular flex w-10 shrink-0 flex-col items-center rounded-[0.65rem] bg-adm-100 py-1 leading-none text-adm-900">
        <span className="text-[1.0625rem] font-extrabold">{d.getDate()}</span>
        <span className="mt-0.5 text-[0.6875rem] font-semibold">{d.toLocaleDateString("it-IT", { month: "short" }).replace(".", "")}</span>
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
  return `${dayLabel(g.reviews[0].createdAt)} · ${votes}`;
}

/**
 * Dentro un menù: **un ospite per riga** («Ospite 1 · 4 voti · media 9,3»), toccata mostra i suoi
 * piatti con voto e commento; l'eliminazione sta lì dentro, riga per riga (con conferma).
 */
function GuestRows({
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
  const guests = new Map<string, AdminReview[]>();
  for (const r of reviews) guests.set(r.nickname, [...(guests.get(r.nickname) ?? []), r]);
  return (
    <ul className="divide-y divide-adm-150 border-t border-blu-150 bg-adm-50">
      {[...guests.entries()].map(([name, rs]) => {
        const isOpen = open === name;
        const avg = avgOf(rs).toFixed(1).replace(".", ",");
        const comments = rs.filter((r) => r.comment?.trim()).length;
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
                  {rs.some((r) => isNew(r.createdAt)) && <span className="size-2 shrink-0 rounded-full bg-blu-600" aria-label="voti nuovi" />}
                </span>
                <span className="block text-(length:--fs-meta) text-grigio">
                  {rs.length} {rs.length === 1 ? "voto" : "voti"}
                  {comments > 0 && ` · ${comments} ${comments === 1 ? "commento" : "commenti"}`} · {dayLabel(rs[0].createdAt)}
                </span>
              </span>
              <span className="tabular flex h-7 min-w-10 shrink-0 items-center justify-center rounded-full bg-oro-50 px-2 text-(length:--fs-ctl) font-bold text-giallo-ink" aria-label={`media ${avg}`}>
                {avg}
              </span>
            </button>
            {isOpen && (
              <ul className="mr-3.5 mb-2.5 ml-16 divide-y divide-blu-150 rounded-[0.75rem] border border-blu-150 bg-white px-3">
                {rs.map((r) => (
                  <li key={r.id} className="flex items-start gap-2.5 py-2">
                    {isNew(r.createdAt) && <span className="sr-only">nuovo</span>}
                    <span className="tabular mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-oro-50 text-[0.75rem] font-bold text-giallo-ink" aria-label={`voto ${r.rating}`}>
                      {r.rating}
                    </span>
                    <span className="min-w-0 flex-1">
                      {r.recipe.quick ? (
                        <span className="block text-(length:--fs-ctl) font-medium">{r.recipe.name}</span>
                      ) : (
                        <Link href={`/ricette/${r.recipe.id}`} className="block text-(length:--fs-ctl) font-medium hover:underline">
                          {r.recipe.name}
                        </Link>
                      )}
                      {r.comment?.trim() && <span className="mt-0.5 block text-(length:--fs-meta) whitespace-pre-wrap text-blu-950">«{r.comment.trim()}»</span>}
                    </span>
                    <IconButton label={`Elimina il voto di ${name} su ${r.recipe.name}`} tone="danger" size="row" onClick={() => onDelete(r.id)}>
                      <Trash2 />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Raggruppate per ricetta o per data: **un voto per riga**, stesso secondo livello degli ospiti
 * (fondo `adm-50`, rientro, pallino piccolo). Toccata mostra commento ed «Elimina».
 */
function VoteRows({
  reviews,
  kind,
  onDelete,
  isNew,
}: {
  reviews: AdminReview[];
  kind: GroupBy;
  onDelete: (id: number) => void;
  isNew: (iso: string) => boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="divide-y divide-adm-150 border-t border-blu-150 bg-adm-50">
      {reviews.map((r) => {
        const isOpen = open === r.id;
        const comment = r.comment?.trim() ?? "";
        // per ricetta: da quale cena; per data: quale piatto
        const context = kind === "recipe" ? (r.menu?.name ?? "Senza menù") : r.recipe.name;
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : r.id)}
              aria-expanded={isOpen}
              className="flex min-h-12 w-full items-center gap-3 py-2 pr-3.5 pl-9 text-left hover:bg-adm-100"
            >
              <ChevronRight className={`size-4 shrink-0 text-grigio transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-semibold">{r.nickname}</span>
                  {isNew(r.createdAt) && <span className="size-2 shrink-0 rounded-full bg-blu-600" aria-label="nuovo" />}
                  {comment && <MessageSquareText className="size-3.5 shrink-0 text-grigio" aria-label="con commento" />}
                </span>
                <span className="block truncate text-(length:--fs-meta) text-grigio">
                  {context}
                  {kind === "recipe" && ` · ${shortDay(r.createdAt)}`}
                </span>
              </span>
              <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-oro-50 text-(length:--fs-ctl) font-bold text-giallo-ink" aria-label={`voto ${r.rating}`}>
                {r.rating}
              </span>
            </button>
            {isOpen && (
              <div className="mr-3.5 mb-2.5 ml-16 flex items-start gap-2.5 rounded-[0.75rem] border border-blu-150 bg-white px-3 py-2">
                <p className="min-w-0 flex-1 text-(length:--fs-ctl) whitespace-pre-wrap">
                  {comment ? `«${comment}»` : <span className="text-grigio">Nessun commento.</span>}
                  {!r.recipe.quick && kind === "date" && (
                    <Link href={`/ricette/${r.recipe.id}`} className="mt-1 block font-semibold text-blu-700 hover:underline">
                      Apri la ricetta ›
                    </Link>
                  )}
                </p>
                <IconButton label={`Elimina il voto di ${r.nickname} su ${r.recipe.name}`} tone="danger" size="row" onClick={() => onDelete(r.id)}>
                  <Trash2 />
                </IconButton>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
