"use client";
import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, Ban, Check, MessageSquarePlus, UserPlus } from "lucide-react";
import { clsx } from "clsx";
import { Field, TextInput, TextArea } from "@/components/ds/Field";
import { Button } from "@/components/ds/Button";
import { Chip, RatingInput } from "@/components/ds/Controls";
import { Modal } from "@/components/ui/Modal";
import { ClocheIcon, PlateIcon } from "@/components/icons";
import { clearLocalStore, useLocalStore } from "@/lib/local-store";

/**
 * Form pubblico «vota le ricette del menù» (`/recensisci/[token]`), **versione 2** del 30/11/2026
 * (mockup `docs/design/schermate/8-vota-v2.html`, pensato per il telefono):
 * - nome facoltativo; piatti **per portata** (`groups`, dal foglio «Per gli ospiti»);
 * - scheda per piatto: miniatura (o piatto vuoto), nome, voto 4.12 a barra (due righe su schede
 *   strette), «1 · non riuscito / perfetto · 10» sotto, «Non l'ho provato», «Commento»;
 * - votato → dopo 600 ms la scheda **si chiude in una riga** (voto nel pallino oro, «Cambia») e la
 *   prossima aperta scorre in vista; non provato → riga tratteggiata con «Annulla»;
 * - barra fissa in fondo (piena, senza sfumatura): «3 di 8 piatti votati», tacche, «Invia»;
 *   «Invia» apre sempre il **riepilogo** (foglio compatto: ogni voto col commento su una riga,
 *   i non provati, i piatti senza voto toccabili) e si conferma da lì;
 * - invio: bottone fermo «Invio…»; se manca la rete il bottone diventa «Riprova» e i voti restano
 *   sul telefono (bozza in `ricettario:review-draft:{token}`, tolta a invio riuscito);
 * - grazie: riepilogo dei voti, saluto dello chef, «Rivedi il menù della serata» (`/ospiti/[token]`).
 * Payload dell'API invariato. Campi a 16px.
 */

interface RecipeOption {
  id: number;
  name: string;
  photo: string | null;
}

export interface ReviewGroup {
  name: string | null;
  recipes: RecipeOption[];
}

interface Entry {
  rating: number;
  comment: string;
  showComment: boolean;
  skipped: boolean;
  /** scheda chiusa in una riga (votata) */
  closed: boolean;
}

interface Draft {
  nickname: string;
  entries: Record<number, Entry>;
}

const EMPTY_ENTRY: Entry = { rating: 0, comment: "", showComment: false, skipped: false, closed: false };
const EMPTY_DRAFT: Draft = { nickname: "", entries: {} };
const parseDraft = (raw: string): Draft => {
  const v: unknown = JSON.parse(raw);
  if (typeof v !== "object" || v === null) return EMPTY_DRAFT;
  const d = v as Partial<Draft>;
  return { nickname: typeof d.nickname === "string" ? d.nickname : "", entries: typeof d.entries === "object" && d.entries ? d.entries : {} };
};

const cardCls = "rounded-card border border-blu-150 bg-white";

function Thumb({ photo, small, gray }: { photo: string | null; small?: boolean; gray?: boolean }) {
  const size = small ? "size-9 rounded-[0.5625rem]" : "size-11 rounded-[0.625rem]";
  if (!photo)
    return (
      <span aria-hidden className={clsx(size, "flex shrink-0 items-center justify-center bg-blu-100 text-blu-250")}>
        <PlateIcon className={small ? "size-4" : "size-5"} />
      </span>
    );
  return (
    <span className={clsx(size, "relative shrink-0 overflow-hidden bg-blu-100")}>
      <Image src={photo} alt="" fill className={clsx("object-cover", gray && "grayscale")} sizes={small ? "36px" : "44px"} />
    </span>
  );
}

export function MenuReviewForm({ token, groups }: { token: string; groups: ReviewGroup[] }) {
  const key = `ricettario:review-draft:${token}`;
  const [draft, setDraft] = useLocalStore<Draft>(key, EMPTY_DRAFT, parseDraft);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ network: boolean; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<{ nickname: string; votes: { name: string; rating: number }[]; skipped: string[] } | null>(null);
  const refs = useRef(new Map<number, HTMLElement>());
  // la bozza più recente anche dentro i timer (la chiusura della scheda arriva 600 ms dopo)
  const latest = useRef(draft);
  useLayoutEffect(() => {
    latest.current = draft;
  }, [draft]);

  const all = groups.flatMap((g) => g.recipes);
  const entryFor = (id: number) => draft.entries[id] ?? EMPTY_ENTRY;
  const write = (next: Draft) => {
    latest.current = next;
    setDraft(next);
  };
  const update = (id: number, patch: Partial<Entry>) => {
    const cur = latest.current;
    write({ ...cur, entries: { ...cur.entries, [id]: { ...(cur.entries[id] ?? EMPTY_ENTRY), ...patch } } });
  };

  const openNext = (after: number) => {
    const i = all.findIndex((r) => r.id === after);
    const next = [...all.slice(i + 1), ...all.slice(0, i)].find((r) => {
      const e = latest.current.entries[r.id];
      return !e || (!e.rating && !e.skipped);
    });
    if (next) refs.current.get(next.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const setRating = (id: number, rating: number) => {
    update(id, { rating, skipped: false });
    setError(null);
    // chi sta scrivendo un commento resta sulla scheda
    if (entryFor(id).showComment) return;
    setTimeout(() => {
      const e = latest.current.entries[id];
      if (!e || e.rating !== rating || e.showComment) return;
      update(id, { closed: true });
      openNext(id);
    }, 600);
  };
  const skip = (id: number) => {
    update(id, { skipped: true, rating: 0, closed: true, showComment: false });
    setTimeout(() => openNext(id), 250);
  };

  const rated = all.filter((r) => entryFor(r.id).rating > 0);
  const skippedList = all.filter((r) => entryFor(r.id).skipped);
  const missing = all.filter((r) => !entryFor(r.id).rating && !entryFor(r.id).skipped);

  const send = async () => {
    setAsking(false);
    const ratings = rated.map((r) => ({ recipeId: r.id, rating: entryFor(r.id).rating, comment: entryFor(r.id).comment.trim() || undefined }));
    if (ratings.length === 0) {
      setError({ network: false, text: "Vota almeno un piatto prima di inviare." });
      return;
    }
    setSending(true);
    setError(null);
    let res: Response | null = null;
    try {
      res = await fetch(`/api/recensisci/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: draft.nickname.trim() || undefined, ratings }),
      });
    } catch {
      res = null;
    }
    setSending(false);
    if (!res) {
      setError({ network: true, text: "Voti non inviati: manca la connessione. Restano su questo telefono finché non riprovi." });
      return;
    }
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError({ network: true, text: d.error ?? "Voti non inviati: qualcosa non ha funzionato. Restano su questo telefono, riprova fra poco." });
      return;
    }
    const d = await res.json();
    setDone({
      nickname: d.nickname,
      votes: rated.map((r) => ({ name: r.name, rating: entryFor(r.id).rating })),
      skipped: skippedList.map((r) => r.name),
    });
    clearLocalStore(key);
    window.scrollTo({ top: 0 });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!rated.length) {
      setError({ network: false, text: "Vota almeno un piatto prima di inviare." });
      return;
    }
    setAsking(true);
  };

  if (done) {
    return (
      <section role="status" className={clsx(cardCls, "mb-8 px-5 pt-6 pb-5 text-center")}>
        <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-verde-50 text-verde">
          <Check className="size-7" strokeWidth={2.5} aria-hidden />
        </span>
        <h2 className="text-(length:--fs-page) font-bold">Grazie, {done.nickname}!</h2>
        <p className="mt-1 text-pretty text-grigio">
          {done.votes.length === 1 ? "Il tuo voto è arrivato" : `I tuoi ${done.votes.length} voti sono arrivati`} in cucina. Servono a decidere cosa rifare alla prossima cena.
        </p>
        <ul className="mt-4 border-t border-blu-150 text-left">
          {done.votes.map((v) => (
            <li key={v.name} className="flex items-center gap-3 border-b border-blu-150 py-2 text-[0.9375rem]">
              <span className="min-w-0 flex-1">{v.name}</span>
              <span className="tabular flex size-8 items-center justify-center rounded-full bg-oro-50 text-(length:--fs-ctl) font-extrabold text-giallo-ink">{v.rating}</span>
            </li>
          ))}
          {done.skipped.map((n) => (
            <li key={n} className="border-b border-blu-150 py-2 text-[0.8125rem] text-grigio">
              {n} · non provato
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[0.9375rem] text-blu-800 italic">«Grazie di essere passati. Alla prossima!» — lo chef</p>
        <div className="mt-4 grid gap-2">
          <Link
            href={`/ospiti/${token}`}
            className="inline-flex h-(--h-btn) items-center justify-center gap-2 rounded-ctl border border-blu-200 bg-white font-semibold hover:bg-blu-100"
          >
            <ClocheIcon className="size-[1.15em]" aria-hidden /> Rivedi il menù della serata
          </Link>
          <Button variant="ghost" icon={<UserPlus />} onClick={() => setDone(null)} className="justify-center">
            Vota per un&apos;altra persona
          </Button>
        </div>
      </section>
    );
  }

  const dish = (recipe: RecipeOption) => {
    const entry = entryFor(recipe.id);
    const setRef = (el: HTMLElement | null) => {
      if (el) refs.current.set(recipe.id, el);
      else refs.current.delete(recipe.id);
    };
    if (entry.closed && (entry.rating || entry.skipped))
      return (
        <li
          key={recipe.id}
          ref={setRef}
          className={clsx(
            "flex min-h-14 items-center gap-2.5 rounded-card border py-2 pr-2 pl-3",
            entry.skipped ? "border-dashed border-blu-250 bg-blu-50" : "border-blu-150 bg-white"
          )}
        >
          <Thumb photo={recipe.photo} small gray={entry.skipped} />
          <h3 className={clsx("min-w-0 flex-1 text-[0.9375rem] leading-snug font-bold", entry.skipped && "font-semibold text-grigio")}>
            {recipe.name}
            <span className="mt-0.5 block truncate text-[0.8125rem] font-normal text-grigio">
              {entry.skipped ? "Non l'hai provato" : entry.comment.trim() ? `«${entry.comment.trim()}»` : "Il tuo voto"}
            </span>
          </h3>
          {!entry.skipped && (
            <span
              className="tabular flex size-9 shrink-0 items-center justify-center rounded-full bg-oro-50 text-[1rem] font-extrabold text-giallo-ink"
              aria-label={`voto ${entry.rating}`}
            >
              {entry.rating}
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => update(recipe.id, entry.skipped ? { skipped: false, closed: false } : { closed: false })}
          >
            {entry.skipped ? "Annulla" : "Cambia"}
          </Button>
        </li>
      );
    return (
      <li key={recipe.id} ref={setRef} className={clsx(cardCls, "flex scroll-mb-28 flex-col gap-2.5 p-3")}>
        <div className="flex items-center gap-2.5">
          <Thumb photo={recipe.photo} />
          <h3 className="line-clamp-2 min-w-0 flex-1 text-[1rem] leading-snug font-bold">{recipe.name}</h3>
        </div>
        <div>
          <RatingInput variant="bar" value={entry.rating || null} onChange={(r) => setRating(recipe.id, r)} label={`Voto per ${recipe.name}, da 1 a 10`} />
          <p aria-hidden className="mt-1 flex justify-between text-[0.75rem] text-grigio">
            <span>1 · non riuscito</span>
            <span>perfetto · 10</span>
          </p>
        </div>
        {entry.showComment && (
          <TextArea
            value={entry.comment}
            onChange={(e) => update(recipe.id, { comment: e.target.value })}
            onBlur={() => entry.rating && update(recipe.id, { showComment: !!entry.comment.trim() })}
            rows={2}
            placeholder="Cosa ti è piaciuto? (facoltativo)"
            aria-label={`Commento su ${recipe.name}`}
            autoFocus
          />
        )}
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
          <Chip icon={<Ban />} onClick={() => skip(recipe.id)}>
            Non l&apos;ho provato
          </Chip>
          {!entry.showComment && (
            <Button variant="ghost" size="sm" icon={<MessageSquarePlus />} onClick={() => update(recipe.id, { showComment: true })}>
              Commento
            </Button>
          )}
          {entry.rating > 0 && entry.showComment && (
            <Button variant="ghost" size="sm" icon={<Check />} onClick={() => { update(recipe.id, { closed: true, showComment: !!entry.comment.trim() }); openNext(recipe.id); }} className="ml-auto">
              Fatto
            </Button>
          )}
        </div>
      </li>
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col">
      <div className="mb-4">
        <Field label="Il tuo nome (facoltativo)" hint={draft.nickname.trim() ? undefined : "Senza nome comparirai come «Ospite» con un numero."}>
          {(p) => (
            <TextInput {...p} value={draft.nickname} onChange={(e) => write({ ...latest.current, nickname: e.target.value })} autoComplete="given-name" placeholder="Come ti chiami?" />
          )}
        </Field>
      </div>

      {groups.map((g, gi) => (
        <section key={gi} aria-labelledby={g.name ? `portata-${gi}` : undefined} className="mb-5">
          {g.name ? (
            <h2 id={`portata-${gi}`} className="mb-2 px-0.5 text-(length:--fs-meta) font-bold tracking-[0.12em] text-grigio uppercase">
              {g.name}
            </h2>
          ) : (
            // elenco unico senza portate: il titolo c'è per chi usa un lettore di schermo (h1 → h2 → h3)
            <h2 className="sr-only">Piatti</h2>
          )}
          <ul className="flex flex-col gap-2">{g.recipes.map(dish)}</ul>
        </section>
      ))}

      {/* fondo fisso, pieno: avanzamento + invio sempre a portata di pollice */}
      <div
        className="sticky bottom-0 -mx-3 border-t border-blu-150 bg-blu-50 px-3 pt-3"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
      >
        {error && (
          <div role="alert" className="mb-2.5 flex items-start gap-2.5 rounded-ctl border border-rosa-200 bg-rosa-50 px-3 py-2.5 text-(length:--fs-ctl)">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rosa" aria-hidden />
            <span>{error.text}</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="mb-1.5 text-[0.8125rem] text-grigio">
              <b className="tabular text-blu-950">
                {rated.length} di {all.length}
              </b>{" "}
              piatti votati{skippedList.length > 0 && ` · ${skippedList.length} non ${skippedList.length === 1 ? "provato" : "provati"}`}
            </p>
            <div className="flex gap-[3px]" aria-hidden>
              {all.map((r) => {
                const e = entryFor(r.id);
                return <i key={r.id} className={clsx("h-1.5 flex-1 rounded-full", e.rating ? "bg-verde" : e.skipped ? "bg-blu-250" : "bg-blu-150")} />;
              })}
            </div>
          </div>
          {/* a 0 voti niente arancio: non si invita a toccare per poi rispondere con un errore */}
          <Button
            type="submit"
            size="lg"
            variant={rated.length || error?.network ? "primary" : "secondary"}
            disabled={sending || (!rated.length && !error?.network)}
            aria-busy={sending || undefined}
          >
            {sending ? "Invio…" : error?.network ? "Riprova" : rated.length ? `Invia ${rated.length} vot${rated.length === 1 ? "o" : "i"}` : "Vota un piatto"}
          </Button>
        </div>
      </div>

      {/* riepilogo prima dell'invio: righe basse, commento su una riga, tutto senza scorrere */}
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="Controlla i tuoi voti"
        variant="sheet"
        size="md"
        footer={
          <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Modifica
            </Button>
            <Button onClick={() => void send()}>
              Invia {rated.length} vot{rated.length === 1 ? "o" : "i"}
            </Button>
          </div>
        }
      >
        <p className="text-(length:--fs-ctl) text-grigio">
          Firmati come <b className="text-blu-950">{draft.nickname.trim() || "Ospite"}</b>
        </p>
        <ul className="mt-2 border-t border-blu-150">
          {rated.map((r) => {
            const e = entryFor(r.id);
            return (
              <li key={r.id} className="flex items-center gap-2.5 border-b border-blu-150 py-1.5">
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[0.9375rem] font-semibold">{r.name}</span>
                  {e.comment.trim() && <span className="block truncate text-[0.8125rem] text-grigio">«{e.comment.trim()}»</span>}
                </span>
                <span
                  className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-oro-50 text-[0.8125rem] font-extrabold text-giallo-ink"
                  aria-label={`voto ${e.rating}`}
                >
                  {e.rating}
                </span>
              </li>
            );
          })}
        </ul>
        {skippedList.length > 0 && (
          <p className="mt-2 text-[0.8125rem] text-grigio">
            Non {skippedList.length === 1 ? "provato" : "provati"}: {skippedList.map((r) => r.name).join(", ")}
          </p>
        )}
        {missing.length > 0 && (
          <div className="mt-2.5 rounded-ctl bg-blu-100 px-3 py-2 text-[0.8125rem]">
            <b>Senza voto ({missing.length}):</b>{" "}
            {missing.map((r, i) => (
              <span key={r.id}>
                {i > 0 && ", "}
                <button
                  type="button"
                  onClick={() => {
                    setAsking(false);
                    setTimeout(() => refs.current.get(r.id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
                  }}
                  className="font-semibold text-blu-700 underline underline-offset-2"
                >
                  {r.name}
                </button>
              </span>
            ))}
          </div>
        )}
      </Modal>
    </form>
  );
}
