/**
 * Forma unica delle unità di misura: «gr» → «g», «qb» → «q.b.», minuscole, refusi noti.
 * Dal 07/12/2026 è anche la forma **salvata**: `createRecipeContent` (lib/api.ts) la applica a ogni
 * salvataggio, la tendina del form (`UnitCombobox`) la propone e i dati vecchi sono stati
 * riscritti da `prisma/normalize-units.ts`. Resta comunque applicata anche in lettura (dettaglio,
 * lista spesa, modalità cucina): costa nulla e copre le unità degli ingredienti extra del menù.
 * `isLongUnit` dice se l'unità è una parola («cucchiaino», «spicchi», «bicchiere») che nella
 * colonna stretta delle quantità va a capo sotto il numero invece di accanto.
 */
const ALIASES: Record<string, string> = {
  gr: "g",
  gg: "g",
  grammi: "g",
  qb: "q.b.",
  "q.b": "q.b.",
  qp: "q.b.",
  lt: "l",
  litri: "l",
  litro: "l",
  pizzicol: "pizzico",
  cucchiani: "cucchiai",
};

export function displayUnit(unit: string | null | undefined): string | null {
  const u = unit?.trim();
  if (!u) return null;
  const low = u.toLowerCase();
  return ALIASES[low] ?? low;
}

/** Oltre i 5 caratteri («q.b.», «kg», «ml» restano accanto al numero) l'unità è una parola. */
export function isLongUnit(unit: string | null | undefined): boolean {
  const u = displayUnit(unit);
  return !!u && u.length > 5;
}
