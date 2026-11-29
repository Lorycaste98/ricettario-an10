"use client";
import { useState } from "react";
import Image from "next/image";
import { Check, MessageSquarePlus } from "lucide-react";
import { clsx } from "clsx";
import { Field, TextInput, TextArea } from "@/components/ds/Field";
import { Button } from "@/components/ds/Button";
import { Chip, RatingInput } from "@/components/ds/Controls";
import { FormError } from "@/components/admin/FormParts";

/**
 * Form pubblico «vota le ricette del menù» (`/recensisci/[token]`, restyle fase 6; **versione slim**
 * del 29/11/2026, pensata per il telefono): nome (facoltativo), una scheda compatta per ricetta
 * (miniatura e nome, voto 4.12 a barra unica che sta in qualsiasi larghezza, «Non l'ho provata» e
 * commento facoltativo), bottone arancio d'invio fisso in fondo. Campi a 16px. Logica e payload invariati.
 */

interface RecipeOption {
  id: number;
  name: string;
  photo: string | null;
}

interface Entry {
  rating: number;
  comment: string;
  showComment: boolean;
  skipped: boolean;
}

const EMPTY_ENTRY: Entry = { rating: 0, comment: "", showComment: false, skipped: false };

const cardCls = "rounded-card border border-blu-150 bg-white p-3";

export function MenuReviewForm({ token, recipes }: { token: string; recipes: RecipeOption[] }) {
  const [nickname, setNickname] = useState("");
  const [entries, setEntries] = useState<Record<number, Entry>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ nickname: string } | null>(null);

  const entryFor = (id: number) => entries[id] ?? EMPTY_ENTRY;
  const update = (id: number, patch: Partial<Entry>) => {
    setEntries((prev) => ({ ...prev, [id]: { ...entryFor(id), ...patch } }));
  };

  const setRating = (id: number, rating: number) => update(id, { rating, skipped: false });
  const toggleSkip = (id: number) => {
    const entry = entryFor(id);
    update(id, entry.skipped ? { skipped: false } : { skipped: true, rating: 0 });
  };

  const ratedCount = Object.values(entries).filter((e) => e.rating > 0).length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ratings = Object.entries(entries)
      .filter(([, v]) => v.rating > 0)
      .map(([recipeId, v]) => ({ recipeId: Number(recipeId), rating: v.rating, comment: v.comment.trim() || undefined }));
    if (ratings.length === 0) { setError("Vota almeno una ricetta prima di inviare"); return; }

    setSubmitting(true);
    setError("");
    const res = await fetch(`/api/recensisci/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname: nickname.trim() || undefined, ratings }),
    });
    if (res.ok) {
      const d = await res.json();
      setDone({ nickname: d.nickname });
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Errore durante l'invio");
    }
    setSubmitting(false);
  };

  const restart = () => {
    setNickname("");
    setEntries({});
    setDone(null);
  };

  if (done) {
    return (
      <div role="status" className="mt-2 flex flex-col items-center gap-3 rounded-card border border-verde-200 bg-verde-50 px-5 py-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-verde text-white">
          <Check className="size-6" strokeWidth={3} aria-hidden />
        </span>
        <p className="text-[1.125rem] font-bold text-blu-950">Grazie per i tuoi voti, {done.nickname}!</p>
        <p className="text-[0.875rem] text-grigio">Sono stati registrati. Puoi chiudere la pagina.</p>
        <Button variant="secondary" onClick={restart} className="mt-1">
          Vota per un&apos;altra persona
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5">
      <div className={cardCls}>
        <Field
          label="Il tuo nome"
          hint={nickname.trim() ? undefined : "Facoltativo: senza nome comparirai come «Ospite» con un numero."}
        >
          {(p) => (
            <TextInput
              {...p}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              autoComplete="given-name"
              placeholder="Come ti chiami?"
            />
          )}
        </Field>
      </div>

      <p className="flex justify-between px-1 pt-1 text-[0.75rem] text-grigio">
        <span>1 = non mi è piaciuto</span>
        <span>10 = memorabile</span>
      </p>

      <ul className="flex flex-col gap-2.5">
        {recipes.map((recipe) => {
          const entry = entryFor(recipe.id);
          return (
            <li key={recipe.id} className={clsx(cardCls, "flex flex-col gap-2.5", entry.skipped && "bg-blu-50")}>
              <div className="flex min-h-10 items-center gap-2.5">
                {/* solo con la foto: il «10» segnaposto, su una pagina di voti, sembrava un voto già dato */}
                {recipe.photo && (
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-[0.625rem] bg-blu-100">
                    <Image src={recipe.photo} alt="" fill className={clsx("object-cover", entry.skipped && "grayscale")} sizes="40px" />
                  </div>
                )}
                <h2 className={clsx("line-clamp-2 min-w-0 flex-1 text-[0.9375rem] leading-snug font-bold", entry.skipped ? "text-grigio" : "text-blu-950")}>
                  {recipe.name}
                </h2>
              </div>

              {entry.skipped ? (
                <p className="flex min-h-11 items-center rounded-[0.625rem] border border-dashed border-blu-200 px-3 text-[0.8125rem] text-grigio">
                  Non l&apos;hai provata: nessun voto per questo piatto.
                </p>
              ) : (
                <RatingInput
                  variant="bar"
                  value={entry.rating || null}
                  onChange={(rating) => setRating(recipe.id, rating)}
                  label={`Voto per ${recipe.name}, da 1 a 10`}
                />
              )}

              {!entry.skipped && entry.showComment && (
                <TextArea
                  value={entry.comment}
                  onChange={(e) => update(recipe.id, { comment: e.target.value })}
                  rows={2}
                  placeholder="Un commento (facoltativo)"
                  aria-label={`Commento su ${recipe.name}`}
                  autoFocus
                />
              )}

              <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                <Chip active={entry.skipped} onClick={() => toggleSkip(recipe.id)}>
                  Non l&apos;ho provata
                </Chip>
                {!entry.skipped && !entry.showComment && (
                  <Button variant="ghost" size="sm" icon={<MessageSquarePlus />} onClick={() => update(recipe.id, { showComment: true })}>
                    Commento
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {error && <FormError>{error}</FormError>}

      {/* fondo fisso: il bottone d'invio resta sempre a portata di pollice */}
      <div
        className="sticky bottom-0 -mx-3 mt-1 bg-linear-to-t from-blu-50 from-70% to-transparent px-3 pt-4"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)" }}
      >
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {ratedCount > 0 ? `Invia ${ratedCount} vot${ratedCount === 1 ? "o" : "i"}` : "Invia i voti"}
        </Button>
      </div>
    </form>
  );
}
