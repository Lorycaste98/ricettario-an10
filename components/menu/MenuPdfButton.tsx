"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { clsx } from "clsx";
import { buttonClasses, headerIconCls } from "@/components/ds/button-classes";
import { Check, ChevronRight, Copy, ExternalLink, FileDown, FileText, ImageIcon, Link2, Loader2, Share2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ds/Button";
import { CutleryIcon, PotIcon } from "@/components/icons";
import { FormError } from "@/components/admin/FormParts";
import { Skeleton } from "@/components/ds/Progress";
import { Banner } from "@/components/ds/Feedback";
import { useAuth } from "@/components/AuthProvider";
import {
  urlToDataUrl,
  logoPngDataUrl,
  safeFileName,
  type PdfButtonHandle,
  type RecipePdfData,
} from "@/components/recipe/RecipePdfButton";
import type { StepIngredientLink } from "@/lib/step-ingredients";
import { GUEST_THEME_INK, guestCardTexts, guestSheet, type GuestCard, type GuestRecipe } from "@/lib/menu-guest-card";
import { GuestMenuEditor, toEditorState, toGuestCard, type GuestEditorState } from "./GuestMenuEditor";
import type { MenuPdfMeta, MenuPdfRecipe, MenuPdfTocItem } from "./MenuPdfDocument";
import { GuestMenuImage } from "./GuestMenuSheet";
import { charsetError } from "@/lib/guest-charset";

export interface MenuPdfProps {
  /** Ricette del menù in ordine. Le "veloci" (`quick`) non hanno dettaglio: solo nell'elenco in copertina */
  menu: MenuPdfMeta & { id: number; photo: string | null; recipes: { id: number; name: string; quick: boolean }[] };
}

/** Risposta (parziale) di GET /api/recipes/[id] usata per il PDF. */
interface RecipeDetailResponse {
  name: string;
  servings: number | null;
  servingsUnit?: string | null;
  prep: number | null;
  cook: number | null;
  notes: string | null;
  links: string | null;
  photo: string | null;
  categories: { name: string; color: string }[];
  tags: { name: string }[];
  ingredients: { id?: number; name: string; qty: number | null; unit: string | null; description: string | null; optional?: boolean; section?: string | null }[];
  steps: { text: string; mins: number | null; kind?: string; stepIngredients?: StepIngredientLink[] }[];
}

/** Una ricetta del menù dopo il caricamento: `detail` nullo = veloce oppure non letta */
interface Loaded {
  name: string;
  quick: boolean;
  detail: RecipeDetailResponse | null;
}

interface GuestData {
  recipes: GuestRecipe[];
  canSave: boolean;
  /** token del link pubblico `/ospiti/[token]` */
  token: string;
  /** codice del link corto `/o/[code]`; null se non si è potuto assegnare */
  code: string | null;
}

/** File pronto (PDF o immagine): si scarica o si manda con il foglio di condivisione del sistema */
interface Ready {
  blob: Blob;
  fileName: string;
  /** «PDF pronto» / «Immagine pronta» */
  kind: "pdf" | "image";
  /** Il foglio degli ospiti è stato generato ma l'organizzazione non si è salvata */
  notSaved?: boolean;
}

type Step = "choose" | "guest" | "guestOut" | "link" | "missing";

function toPdfData(r: RecipeDetailResponse): RecipePdfData {
  return {
    name: r.name,
    servings: r.servings,
    servingsUnit: r.servingsUnit ?? null,
    prep: r.prep,
    cook: r.cook,
    notes: r.notes,
    links: r.links,
    photo: r.photo,
    categories: r.categories.map((c) => ({ name: c.name, color: c.color })),
    tags: r.tags.map((t) => ({ name: t.name })),
    ingredients: r.ingredients.map((i) => ({
      id: i.id, name: i.name, qty: i.qty, unit: i.unit, description: i.description, optional: i.optional, section: i.section ?? null,
    })),
    steps: r.steps.map((s) => ({ text: s.text, mins: s.mins, kind: s.kind, stepIngredients: s.stepIngredients })),
  };
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Condivisione di file: Safari iPhone/iPad, Chrome Android, Edge/Chrome su Windows e macOS */
function canShareFile(file: File): boolean {
  return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

/**
 * Esporta il menù in PDF: bottone tondo con icona (3.10) nella testata del dettaglio menù.
 * - Visitatori: scarica subito il PDF «Per la cucina».
 * - Admin: finestra «Esporta» (10.1) con la scelta fra **Per la cucina** (PDF: lista dei piatti +
 *   ricette con ingredienti e passi, `MenuPdfDocument`) e **Per gli ospiti**: organizzazione per
 *   portate (`GuestMenuEditor`, salvata col menù in `MenuGuestCard` su «Avanti»), poi tre uscite
 *   (27/11/2026): **PDF** A4 (`GuestMenuPdfDocument`), **Immagine** PNG (fotografia con
 *   `html-to-image` di `GuestMenuImage`, la busta già aperta, disegnata fuori schermo) e **Link** alla pagina
 *   pubblica `/ospiti/[token]` (Copia, Invia, Apri). PDF e immagine si **scaricano da soli** appena
 *   pronti (01/12/2026: prima c'era un passo «PDF pronto» con «Scarica»); la finestra resta sulla
 *   scelta con la riga verde «Scaricato …» e, dove c'è, «Invia» (`navigator.share`): iOS accetta
 *   `navigator.share` solo dentro un gesto dell'utente, non al termine di un'attesa, quindi resta un
 *   tocco a parte. Ogni passo dopo il primo ha «Indietro».
 */
export function MenuPdfButton({ menu, ref, className }: MenuPdfProps & { ref?: Ref<PdfButtonHandle>; className?: string }) {
  const { isAdmin } = useAuth();
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState<"kitchen" | "guest" | "pdf" | "image" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Ricette che non si sono potute leggere: si chiede se esportare senza
  const [missing, setMissing] = useState<{ failed: string[]; loaded: Loaded[] } | null>(null);
  const [guest, setGuest] = useState<GuestData | null>(null);
  const [draft, setDraft] = useState<GuestEditorState | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  // organizzazione degli ospiti non salvata (tabella mancante o errore): l'avviso nel passo finale
  const [notSaved, setNotSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  // il foglio ospiti disegnato fuori schermo: da qui si fa l'immagine PNG
  const sheetRef = useRef<HTMLDivElement>(null);

  const close = () => {
    if (busy) return;
    setStep(null);
    setError(null);
    setMissing(null);
    setReady(null);
  };

  /** Cambio di passo: la riga «Scaricato» e gli errori valgono solo dove sono nati */
  const go = (next: Step) => {
    setStep(next);
    setError(null);
    setReady(null);
  };

  const fileFor = (kind: "cucina" | "ospiti", ext = "pdf") => `${safeFileName(menu.name, "menu")} - ${kind}.${ext}`;

  /* ── Per la cucina ── */

  const buildKitchen = async (loaded: Loaded[]): Promise<Blob> => {
    // Elenco della prima pagina: tutte le ricette in ordine di menù, veloci comprese
    const toc: MenuPdfTocItem[] = loaded.map((r) => ({ name: r.detail?.name ?? r.name, quick: r.quick }));

    const [{ pdf }, { MenuPdfDocument }] = await Promise.all([
      import("@react-pdf/renderer"),
      import("./MenuPdfDocument"),
    ]);

    const recipes: MenuPdfRecipe[] = await Promise.all(
      loaded.flatMap((r, i) =>
        r.detail
          ? [
              (async () => {
                const recipe = toPdfData(r.detail!);
                const photoData = recipe.photo ? await urlToDataUrl(recipe.photo) : undefined;
                return { recipe, photoData, number: i + 1 };
              })(),
            ]
          : []
      )
    );

    const [coverPhoto, logoData] = await Promise.all([
      menu.photo ? urlToDataUrl(menu.photo) : Promise.resolve(undefined),
      logoPngDataUrl(),
    ]);

    return pdf(
      <MenuPdfDocument
        menu={{ name: menu.name, description: menu.description, date: menu.date, servingTime: menu.servingTime, people: menu.people }}
        recipes={recipes}
        toc={toc}
        coverPhoto={coverPhoto}
        logoData={logoData}
      />
    ).toBlob();
  };

  /** Consegna il file: si scarica subito; l'admin resta nella finestra con «Scaricato» e, dove c'è, «Invia» */
  const deliver = (blob: Blob, fileName: string, notSaved?: boolean, kind: Ready["kind"] = "pdf") => {
    download(blob, fileName);
    if (isAdmin) setReady({ blob, fileName, notSaved, kind });
    else setStep(null);
  };

  const exportKitchen = async (loaded?: Loaded[]) => {
    if (busy) return;
    setBusy("kitchen");
    setError(null);
    setReady(null);
    try {
      let list = loaded;
      if (!list) {
        // Dettaglio completo di ogni ricetta (ingredienti, passi). Le veloci non si scaricano:
        // non hanno dettaglio (l'API risponde 404). Una ricetta che non risponde non deve far
        // fallire tutto il menù: la si segnala.
        const results: Loaded[] = await Promise.all(
          menu.recipes.map(async ({ id, name, quick }): Promise<Loaded> => {
            if (quick) return { name, quick: true, detail: null };
            try {
              const res = await fetch(`/api/recipes/${id}`);
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              return { name, quick: false, detail: (await res.json()) as RecipeDetailResponse };
            } catch (e) {
              console.error(`Errore export PDF menù: ricetta «${name}» (${id})`, e);
              return { name, quick: false, detail: null };
            }
          })
        );
        const failed = results.filter((r) => !r.quick && !r.detail);
        if (failed.length > 0) {
          setMissing({ failed: failed.map((r) => r.name), loaded: results.filter((r) => r.quick || r.detail) });
          setStep("missing");
          return;
        }
        list = results;
      }
      // da «Ricetta non disponibile» si torna alla scelta, dove compare «Scaricato»
      if (loaded) setStep("choose");
      deliver(await buildKitchen(list), fileFor("cucina"));
    } catch (e) {
      console.error("Errore export PDF menù", e);
      setError("Non sono riuscito a creare il PDF.");
      if (!isAdmin) setStep("missing");
    } finally {
      setBusy(null);
    }
  };

  /* ── Per gli ospiti ── */

  const openGuest = async () => {
    go("guest");
    if (guest) return;
    try {
      const res = await fetch(`/api/menus/${menu.id}/guest-card`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { card: GuestCard; recipes: GuestRecipe[]; canSave: boolean; token: string; code: string | null };
      setGuest({ recipes: data.recipes, canSave: data.canSave, token: data.token, code: data.code });
      setDraft(toEditorState(data.card));
    } catch (e) {
      console.error("Errore lettura foglio ospiti", e);
      setError("Non riesco a leggere le ricette del menù.");
    }
  };

  /** «Avanti»: salva l'organizzazione (serve anche al link, che mostra quella salvata) e passa alla scelta dell'uscita */
  const saveGuest = async () => {
    if (!guest || !draft || busy) return;
    // portate e voci scritte a mano: solo caratteri che PDF, immagine e link mostrano uguali
    const card = toGuestCard(draft);
    const badChars = charsetError("Il foglio", ...guestCardTexts(card));
    if (badChars) { setError(badChars); return; }
    setBusy("guest");
    setError(null);
    let failed = !guest.canSave;
    if (guest.canSave) {
      const res = await fetch(`/api/menus/${menu.id}/guest-card`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(card),
      }).catch(() => null);
      failed = !res?.ok;
    }
    setNotSaved(failed);
    setBusy(null);
    go("guestOut");
  };

  const guestPdf = async () => {
    if (!guest || !draft || busy) return;
    setBusy("pdf");
    setError(null);
    setReady(null);
    try {
      const card = toGuestCard(draft);
      const [{ pdf }, { GuestMenuPdfDocument }, logo] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./GuestMenuPdfDocument"),
        logoPngDataUrl("blu", GUEST_THEME_INK[card.theme]),
      ]);
      const blob = await pdf(
        <GuestMenuPdfDocument
          menu={{ name: menu.name, description: menu.description, date: menu.date, servingTime: menu.servingTime }}
          sheet={guestSheet(card, guest.recipes)}
          logo={logo}
        />
      ).toBlob();
      deliver(blob, fileFor("ospiti"), notSaved);
    } catch (e) {
      console.error("Errore PDF ospiti", e);
      setError("Non sono riuscito a creare il PDF.");
    } finally {
      setBusy(null);
    }
  };

  /** Immagine: «fotografia» del foglio web disegnato fuori schermo (stesso disegno del link) */
  const guestImage = async () => {
    const node = sheetRef.current;
    if (!node || busy) return;
    setBusy("image");
    setError(null);
    setReady(null);
    try {
      const { toBlob } = await import("html-to-image");
      // i caratteri del foglio (guest-fonts.ts) devono essere caricati prima della fotografia
      await document.fonts.ready;
      const opts = { pixelRatio: 2, style: { position: "static", left: "0", top: "0" } };
      // Safari a volte disegna le immagini solo dal secondo giro: il primo «scalda» la cache
      await toBlob(node, opts).catch(() => null);
      const blob = await toBlob(node, opts);
      if (!blob) throw new Error("immagine vuota");
      deliver(blob, fileFor("ospiti", "png"), notSaved, "image");
    } catch (e) {
      console.error("Errore immagine ospiti", e);
      setError("Non sono riuscito a creare l'immagine.");
    } finally {
      setBusy(null);
    }
  };

  // link corto `/o/[code]` (lib/short-code.ts); senza codice quello lungo col token
  const guestUrl = () => (guest ? `${window.location.origin}${guest.code ? `/o/${guest.code}` : `/ospiti/${guest.token}`}` : "");

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(guestUrl());
      setCopied(true);
    } catch {
      setError("Non riesco a copiare: tieni premuto sul link per copiarlo.");
    }
  };

  const shareLink = async () => {
    try {
      await navigator.share({ url: guestUrl(), title: menu.name });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Condivisione non riuscita: copia il link e mandalo a mano.");
    }
  };

  /* ── Scaricato ── */

  const share = async () => {
    if (!ready) return;
    const file = new File([ready.blob], ready.fileName, { type: ready.blob.type || "application/pdf" });
    try {
      await navigator.share({ files: [file], title: menu.name });
    } catch (e) {
      // Annullato dall'utente: nessun errore da mostrare
      if (e instanceof DOMException && e.name === "AbortError") return;
      console.error("Condivisione non riuscita", e);
      setError("Condivisione non riuscita: scarica il file e mandalo a mano.");
    }
  };

  const onButton = () => {
    if (isAdmin) go("choose");
    else void exportKitchen();
  };

  useImperativeHandle(ref, () => ({ start: () => { if (busy === null && menu.recipes.length > 0) onButton(); } }));

  const shareable = ready ? canShareFile(new File([ready.blob], ready.fileName, { type: ready.blob.type || "application/pdf" })) : false;
  const canShareUrl = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const canSkip = missing?.loaded.some((r) => !r.quick) ?? false;
  // piatti fuori da ogni portata: nel foglio per gli ospiti vanno in fondo (avviso prima di esportare)
  const loose = guest && draft ? guestSheet(toGuestCard(draft), guest.recipes).loose.length : 0;

  const title =
    step === "guest"
      ? "Menù per gli ospiti"
      : step === "guestOut"
        ? "Come lo mandi?"
        : step === "link"
          ? "Link del menù"
          : step === "missing"
            ? "Ricetta non disponibile"
            : "Esporta il menù";

  const footer =
    step === "guest" ? (
      <div className="flex w-full justify-between gap-2.5">
        <Button variant="secondary" onClick={() => go("choose")} disabled={!!busy}>
          Indietro
        </Button>
        <Button onClick={() => void saveGuest()} loading={busy === "guest"} disabled={!draft}>
          Avanti
        </Button>
      </div>
    ) : undefined;

  // Riga «Scaricato»: il file è già partito, qui si conferma e, dove si può, lo si manda
  const saved = ready && (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-ctl border border-verde-200 bg-verde-50 px-3 py-2">
      <Check className="size-5 shrink-0 text-verde" aria-hidden />
      <p className="min-w-0 flex-1 text-(length:--fs-ctl)">
        <span className="font-semibold text-verde">{ready.kind === "image" ? "Immagine scaricata" : "PDF scaricato"}</span>
        <span className="block break-all text-grigio">{ready.fileName}</span>
      </p>
      {shareable && (
        <Button size="sm" variant="secondary" icon={<Share2 />} onClick={() => void share()}>
          Invia
        </Button>
      )}
    </div>
  );

  return (
    <>
      <Modal open={step !== null} onClose={close} title={title} size={step === "guest" ? "lg" : "sm"} footer={footer}>
        {step === "choose" && (
          <div className="flex flex-col gap-2.5">
            <ChoiceCard
              icon={<PotIcon />}
              title="Per la cucina"
              text="Elenco dei piatti, poi ogni ricetta con ingredienti e passi."
              loading={busy === "kitchen"}
              disabled={!!busy || menu.recipes.length === 0}
              onClick={() => void exportKitchen()}
            />
            <ChoiceCard
              icon={<CutleryIcon />}
              title="Per gli ospiti"
              text="Un menù da tavola da mandare ad amici e parenti, con i piatti divisi per portata."
              disabled={!!busy}
              onClick={() => void openGuest()}
            />
            {saved}
            {error && <FormError>{error}</FormError>}
          </div>
        )}

        {step === "guest" &&
          (draft && guest ? (
            <div className="flex flex-col gap-4">
              {!guest.canSave && (
                <p className="rounded-ctl bg-blu-50 px-3 py-2 text-[0.875rem] text-grigio">L&apos;organizzazione per portate non si può ancora salvare: il PDF si crea lo stesso.</p>
              )}
              <GuestMenuEditor value={draft} onChange={setDraft} recipes={guest.recipes} />
              {error && <FormError>{error}</FormError>}
            </div>
          ) : error ? (
            <FormError action={<Button size="sm" variant="secondary" onClick={() => { setGuest(null); void openGuest(); }}>Riprova</Button>}>
              {error}
            </FormError>
          ) : (
            <div className="flex flex-col gap-3" aria-busy>
              <Skeleton className="h-(--h-btn) w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ))}

        {step === "guestOut" && (
          <div className="flex flex-col gap-2.5">
            {notSaved && <p className="text-[0.875rem] text-grigio">L&apos;organizzazione per portate non è stata salvata: il link mostra quella di prima.</p>}
            {loose > 0 && (
              <Banner
                action={
                  <Button size="sm" variant="secondary" onClick={() => go("guest")} disabled={!!busy}>
                    Sistema
                  </Button>
                }
              >
                {loose === 1 ? "1 piatto senza portata: finirà" : `${loose} piatti senza portata: finiranno`} in fondo, senza titolo.
              </Banner>
            )}
            <ChoiceCard
              icon={<FileText />}
              title="PDF"
              text="Foglio A4 da stampare, appendere o mettere in tavola."
              loading={busy === "pdf"}
              disabled={!!busy}
              onClick={() => void guestPdf()}
            />
            <ChoiceCard
              icon={<ImageIcon />}
              title="Immagine"
              text="Da mandare in chat: si vede subito, senza aprire niente."
              loading={busy === "image"}
              disabled={!!busy}
              onClick={() => void guestImage()}
            />
            <ChoiceCard
              icon={<Link2 />}
              title="Link"
              text="Una pagina web del menù, sempre aggiornata. Dopo la cena propone di votare i piatti."
              disabled={!!busy}
              onClick={() => {
                setCopied(false);
                go("link");
              }}
            />
            {saved}
            {error && <FormError>{error}</FormError>}
            <Button variant="ghost" className="self-start" onClick={() => go("guest")} disabled={!!busy}>
              Indietro
            </Button>
            {/* foglio web fuori schermo: è quello che diventa l'immagine */}
            {guest && draft && (
              <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px]">
                <GuestMenuImage ref={sheetRef} menu={menu} sheet={guestSheet(toGuestCard(draft), guest.recipes)} />
              </div>
            )}
          </div>
        )}

        {step === "link" && guest && (
          <div className="flex flex-col gap-4">
            <p className="text-[0.875rem] text-grigio">
              Chi apre il link vede il menù con le portate di adesso: se lo cambi, la pagina si aggiorna da sola.
            </p>
            <p className="rounded-ctl border border-blu-150 bg-blu-50 px-3 py-2.5 text-[0.875rem] break-all select-all">{guestUrl()}</p>
            <div className="flex flex-wrap gap-2.5">
              <Button icon={<Copy />} onClick={() => void copyLink()}>
                {copied ? "Copiato" : "Copia link"}
              </Button>
              {canShareUrl && (
                <Button variant="secondary" icon={<Share2 />} onClick={() => void shareLink()}>
                  Invia
                </Button>
              )}
              <a href={guestUrl()} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "md")}>
                <ExternalLink aria-hidden /> Apri
              </a>
            </div>
            <Button variant="ghost" className="self-start" onClick={() => go("guestOut")}>
              Indietro
            </Button>
            {error && <FormError>{error}</FormError>}
          </div>
        )}

        {step === "missing" && (
          <>
            {missing ? (
              <p className="text-grigio">
                {missing.failed.length === 1 ? "Non riesco a leggere la ricetta " : "Non riesco a leggere le ricette "}
                <strong className="text-blu-950">{missing.failed.map((n) => `«${n}»`).join(", ")}</strong>.{" "}
                {canSkip
                  ? `Vuoi esportare il PDF senza ${missing.failed.length === 1 ? "questa ricetta" : "queste ricette"}?`
                  : "Nessun'altra ricetta del menù da esportare."}
              </p>
            ) : (
              <p className="text-grigio">{error}</p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              {isAdmin && (
                <Button variant="ghost" className="mr-auto" onClick={() => go("choose")} disabled={!!busy}>
                  Indietro
                </Button>
              )}
              <Button variant="secondary" onClick={close} disabled={!!busy}>
                Annulla
              </Button>
              {missing && canSkip && (
                <Button loading={busy === "kitchen"} onClick={() => void exportKitchen(missing.loaded)}>
                  Esporta senza
                </Button>
              )}
            </div>
          </>
        )}

      </Modal>

      <button
        type="button"
        onClick={onButton}
        disabled={busy !== null || menu.recipes.length === 0}
        aria-label="Esporta"
        title="Esporta"
        className={clsx(headerIconCls, className)}
      >
        {busy && step === null ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <FileDown />}
      </button>
    </>
  );
}

/** Opzione della finestra di scelta: icona del progetto, titolo e una riga di spiegazione */
function ChoiceCard({
  icon,
  title,
  text,
  onClick,
  loading = false,
  disabled = false,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-[0.85em] rounded-card border border-blu-150 bg-white p-[0.85em] text-left transition-colors hover:bg-blu-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blu-600/35 disabled:opacity-60"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-ctl bg-blu-120 text-blu-800 [&_svg]:size-6" aria-hidden>
        {loading ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-[0.875rem] leading-snug text-grigio">{text}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-grigio" aria-hidden />
    </button>
  );
}
