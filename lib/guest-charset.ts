/**
 * **Caratteri ammessi nei testi del menù per gli ospiti** (14/12/2026): nome e descrizione del
 * menù, nomi delle ricette, portate e voci scritte a mano del foglio. Sono quelli dentro i file
 * dei caratteri del PDF (`public/fonts/ospiti/`, generati da
 * `docs/design/fonts/build-guest-pdf-fonts.mjs`, che legge questa stessa lista): lettere latine con
 * gli accenti, Latin Extended-A e la punteggiatura tipografica. Un carattere fuori lista nel PDF
 * sparisce o esce come segni sbagliati sopra le lettere vicine (emoji, greco), mentre sul link e
 * nell'immagine si vedrebbe: per non avere tre risultati diversi lo si ferma **al salvataggio**,
 * nel form e nell'API. Modulo puro, senza "use client": lo usano form, API e script.
 */

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join("");

/** I caratteri dei file del PDF (gli a capo e le tabulazioni non si disegnano: ammessi a parte) */
export const GUEST_CHARSET = range(0x20, 0x7e) + range(0xa0, 0xff) + range(0x100, 0x17f) + "‘’‚“”„†‡•…‰‹›€™–—′″⁄";

const ALLOWED = new Set([...GUEST_CHARSET, "\n", "\r", "\t"]);
const graphemes = new Intl.Segmenter("it", { granularity: "grapheme" });

/** I caratteri non ammessi nei testi, ognuno una volta sola (un'emoji composta conta come uno) */
export function unsupportedChars(...texts: (string | null | undefined)[]): string[] {
  const bad = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const { segment } of graphemes.segment(text)) {
      if ([...segment].some((c) => !ALLOWED.has(c))) bad.add(segment);
    }
  }
  return [...bad];
}

/** Messaggio per il form e l'API, `null` se i testi vanno bene. `what` = «Il nome», «La descrizione»… */
export function charsetError(what: string, ...texts: (string | null | undefined)[]): string | null {
  const bad = unsupportedChars(...texts);
  if (bad.length === 0) return null;
  return `${what} contiene ${bad.length === 1 ? "un carattere" : "caratteri"} che il menù per gli ospiti non può mostrare: ${bad.join(" ")}. ${bad.length === 1 ? "Toglilo" : "Toglili"} per salvare.`;
}

/** Rete di sicurezza del PDF per i dati salvati prima del controllo: toglie i caratteri non ammessi */
export function stripUnsupported(text: string): string {
  let out = "";
  for (const { segment } of graphemes.segment(text)) {
    if (![...segment].some((c) => !ALLOWED.has(c))) out += segment;
  }
  return out.replace(/ {2,}/g, " ").trim();
}
