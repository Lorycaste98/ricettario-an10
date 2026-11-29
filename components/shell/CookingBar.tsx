"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { clsx } from "clsx";
import {
  finishedCount,
  formatCountdown,
  groupByMenu,
  openCookingDock,
  remainingMs,
  useCookingSession,
  useNow,
  type CookingRecipe,
  type CookingTimer,
} from "@/lib/cooking-session";
import { useRecipeProgress } from "@/lib/recipe-progress";
import { motion, useIsPresent } from "motion/react";
import Link from "next/link";
import Image from "next/image";
import { ClocheIcon, PotIcon } from "@/components/icons";
import { An10LogoAnimated } from "@/components/brand/An10LogoAnimated";

/**
 * «Sto cucinando» nella cornice (tavola 8.4): fila blu in cima, una scheda per ricetta in corso.
 * Toccando si apre il pannello di sempre (`CookingDock`, via `openCookingDock`).
 * I dati vengono da `lib/cooking-session.ts` e `lib/recipe-progress.ts`, che non cambiano.
 */

function useCookingData() {
  const session = useCookingSession();
  const running = session.timers.filter((t) => t.status === "running" && t.endsAt !== null);
  const now = useNow(running.length > 0);
  const recipes = [...session.recipes].sort((a, b) => a.addedAt - b.addedAt);
  return { session, recipes, now, finished: finishedCount(session) };
}

/** Timer da mostrare per una ricetta: prima quelli finiti, poi il più vicino alla scadenza. */
function pickTimer(timers: CookingTimer[]): CookingTimer | undefined {
  const done = timers.find((t) => t.status === "done");
  if (done) return done;
  return [...timers].sort((a, b) => (a.endsAt ?? Infinity) - (b.endsAt ?? Infinity))[0];
}

function TimerText({ timer, now, className }: { timer: CookingTimer | undefined; now: number; className?: string }) {
  if (!timer) return null;
  if (timer.status === "done") return <span className={clsx("font-bold text-rosa", className)}>Finito!</span>;
  return <span className={clsx("tabular font-bold", className)}>{formatCountdown(remainingMs(timer, now))}</span>;
}

/**
 * 8.4 · scheda di una ricetta in corso. Due misure, decise dalla larghezza della cornice:
 * - **stretta** (telefono, contenitore < 620px): scheda piccola, nome su due righe (si riconosce la
 *   ricetta) e sotto una barretta dei passi fatti con «N/M» o il timer: ne stanno quasi tre in vista;
 * - **larga**: nome, «N/M · passo» sotto, timer a destra.
 */
function Ticket({ recipe, timers, now }: { recipe: CookingRecipe; timers: CookingTimer[]; now: number }) {
  const [done] = useRecipeProgress(recipe.recipeId, recipe.steps.length);
  const total = recipe.steps.length;
  const current = recipe.steps.findIndex((_, i) => !done.has(i));
  const step = current >= 0 ? recipe.steps[current] : undefined;
  const doneCount = recipe.steps.filter((_, i) => done.has(i)).length;
  const timer = pickTimer(timers);
  const border = !step ? "border-l-verde" : step.kind === "WAIT" ? "border-l-giallo-400" : step.kind === "COOK" ? "border-l-arancio" : "border-l-blu-300";
  return (
    <button
      type="button"
      onClick={openCookingDock}
      aria-label={`${recipe.name}: ${total === 0 ? "nessuna procedura" : step ? `passo ${current + 1} di ${total}` : "tutti i passi fatti"}`}
      className={clsx(
        "ticket-in flex shrink-0 rounded-[0.625rem] border-l-4 bg-white text-left text-blu-950 hover:bg-blu-50",
        "w-[clamp(5.75rem,25cqi,8.5rem)] flex-col gap-1 px-2 py-1",
        // larga: due schede quasi intere in vista, la terza si intravede
        "@min-[620px]:w-[clamp(9.5rem,42cqi,17rem)] @min-[620px]:flex-row @min-[620px]:items-center @min-[620px]:gap-2 @min-[620px]:px-2.5 @min-[620px]:py-1.5",
        border
      )}
    >
      {/* stretta: con la foto si vede solo la foto (il nome resta nell'aria-label) */}
      {recipe.photo && (
        <Image src={recipe.photo} alt="" width={136} height={64} sizes="136px" className="h-[1.875rem] w-full rounded-[0.375rem] object-cover @min-[620px]:hidden" />
      )}
      <span className={clsx("min-w-0 flex-1", recipe.photo && "hidden @min-[620px]:block")}>
        <span className="line-clamp-2 h-[1.875rem] text-[0.75rem] leading-[0.9375rem] font-bold @min-[620px]:line-clamp-1 @min-[620px]:h-auto @min-[620px]:text-[0.8125rem] @min-[620px]:leading-snug">
          {recipe.name}
        </span>
        <span className="hidden truncate text-[0.6875rem] leading-snug text-grigio @min-[620px]:block">
          {total === 0 ? "Nessuna procedura" : step ? `${current + 1}/${total} · ${step.text}` : "Tutti i passi fatti"}
        </span>
      </span>
      {/* stretta: barretta dei passi + timer (o N/M) */}
      <span aria-hidden className="flex h-3 items-center gap-1.5 @min-[620px]:hidden">
        {total > 0 && (
          <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-blu-100">
            <span className={clsx("block h-full rounded-full", step ? "bg-blu-600" : "bg-verde")} style={{ width: `${(doneCount / total) * 100}%` }} />
          </span>
        )}
        {timer ? (
          <TimerText timer={timer} now={now} className="text-[0.6875rem] leading-none text-ambra" />
        ) : (
          total > 0 && <span className="tabular text-[0.625rem] leading-none text-grigio">{step ? `${current + 1}/${total}` : "fatto"}</span>
        )}
      </span>
      <TimerText timer={timer} now={now} className="hidden text-[0.875rem] text-ambra @min-[620px]:inline" />
    </button>
  );
}

/**
 * Scorrimento delle schede con le **sfumature ai lati**: a destra finché ci sono altre schede
 * oltre il bordo, a sinistra quando si è scorso. Così si capisce che la fila continua.
 */
function useScrollEdges(count: number) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft > 4;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((p) => (p.start === start && p.end === end ? p : { start, end }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const c of el.children) ro.observe(c);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [el, count]);
  const fade = "2.25rem";
  const mask =
    edges.start || edges.end
      ? `linear-gradient(to right, ${edges.start ? `transparent, #000 ${fade}` : "#000"}, ${edges.end ? `#000 calc(100% - ${fade}), transparent` : "#000"})`
      : undefined;
  const style: CSSProperties | undefined = mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined;
  return [setEl, style] as const;
}

/**
 * Fila in cima alla pagina (8.4 · a tutte le larghezze dal 27/11/2026: la vecchia mini-barra 9.3
 * mostrava solo la prima ricetta e un contatore). A sinistra, fermi, il **logo AN10** (quando la fila
 * c'è, il logo della testata sparisce: il logo resta uno per pagina) e la pentola col numero dei timer
 * finiti, punto d'arrivo della pentola che vola (`data-cooking-target`, `lib/cooking-fly.ts`); poi
 * una scheda per ricetta, che scorre in orizzontale. Resta in vista mentre si scorre.
 *
 * La monta AppShell dentro `AnimatePresence`: `animate` = è comparsa ora (prima ricetta aggiunta) e
 * il logo si disegna; quando esce (ultima ricetta tolta) il logo si smonta al contrario e poi la fila
 * si chiude. Con «Riduci movimento» niente di tutto questo.
 */
export function CookingRow({ sticky = true, animate = false }: { sticky?: boolean; animate?: boolean }) {
  const { recipes, now, finished, session } = useCookingData();
  const present = useIsPresent();
  const [scrollerEl, scrollerFade] = useScrollEdges(recipes.length);
  const groups = groupByMenu(recipes);
  const hasMenu = groups.some((g) => g.menu);
  return (
    <motion.div
      // all'apertura della pagina (animate falso) compare e sparisce senza animazioni
      initial={animate ? { height: 0 } : false}
      animate={{ height: "auto", transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ height: 0, transition: animate ? { duration: 0.28, ease: [0.4, 0, 1, 1], delay: 0.6 } : { duration: 0 } }}
      className={clsx(sticky && "sticky top-0 z-30", "shrink-0 overflow-hidden bg-blu-600")}
    >
      <div
        role="region"
        aria-label={`Sto cucinando: ${recipes.length} ${recipes.length === 1 ? "ricetta" : "ricette"}${finished ? `, ${finished} timer finiti` : ""}`}
        className="flex items-center gap-2 py-2 pl-(--pad)"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)" }}
      >
        <An10LogoAnimated
          title="Ricettario AN10"
          play={!present ? (animate ? "out" : "still") : animate ? "in" : "still"}
          className="h-5 w-auto shrink-0 text-white @min-[620px]:h-6"
        />
        <button
          type="button"
          onClick={openCookingDock}
          aria-label="Apri il pannello «Sto cucinando»"
          className="relative ml-1 flex h-11 shrink-0 items-center border-l border-blu-300 pr-2 pl-2.5 text-white"
        >
          <span data-cooking-target className="flex">
            <PotIcon className="size-6" />
          </span>
          {/* numero delle ricette in corso (arancio); i timer finiti in rosa sotto */}
          <span className="tabular absolute top-0.5 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-arancio-pieno px-1 text-[10px] font-bold ring-2 ring-blu-600">
            {recipes.length}
          </span>
          {finished > 0 && (
            <span
              aria-hidden
              className="tabular absolute right-0 bottom-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rosa px-1 text-[10px] font-bold ring-2 ring-blu-600"
            >
              {finished}
            </span>
          )}
        </button>
        <div ref={scrollerEl} style={scrollerFade} className="flex min-w-0 flex-1 items-end gap-2 overflow-x-auto pr-(--pad) [scrollbar-width:none]">
          {groups.map((g) => {
            const tickets = g.recipes.map((r) => (
              <Ticket key={r.recipeId} recipe={r} timers={session.timers.filter((t) => t.recipeId === r.recipeId)} now={now} />
            ));
            // senza menù: allineate alle schede dentro i blocchi dei menù (stessa riga, stesso fondo)
            if (!g.menu) return hasMenu ? tickets.map((t) => <div key={t.key} className="flex shrink-0 pb-1">{t}</div>) : tickets;
            // ricette di un menù: insieme, dietro l'etichetta del menù (porta alla modalità cucina)
            return (
              <div key={`menu-${g.menu.id}`} className="ticket-in flex shrink-0 flex-col gap-0.5 rounded-[0.75rem] bg-blu-700 px-1 pt-0.5 pb-1">
                <Link
                  href={`/menu/${g.menu.id}/cucina`}
                  aria-label={`Menù ${g.menu.name}: apri la modalità cucina`}
                  className="flex max-w-0 min-w-full items-center gap-1 px-1 text-white"
                >
                  <ClocheIcon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate text-[0.6875rem] leading-tight font-bold">{g.menu.name}</span>
                </Link>
                <div className="flex gap-1.5">{tickets}</div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

/** true se c'è almeno una ricetta in corso */
export function useHasCooking() {
  const session = useCookingSession();
  return session.hydrated && session.recipes.length > 0;
}

/**
 * Per le animazioni della cornice: `cooking` e `changed` = la fila è comparsa o sparita **dopo** il
 * primo caricamento (all'apertura della pagina, con ricette già in corso, niente animazioni).
 */
export function useCookingPresence() {
  const session = useCookingSession();
  const cooking = session.hydrated && session.recipes.length > 0;
  const [prev, setPrev] = useState<boolean | null>(null);
  const [changed, setChanged] = useState(false);
  if (session.hydrated && prev !== cooking) {
    if (prev !== null) setChanged(true);
    setPrev(cooking);
  }
  return { hydrated: session.hydrated, cooking, changed };
}
