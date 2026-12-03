/**
 * Link corti per gli ospiti (01/12/2026): `/o/[code]` = menù per gli ospiti, `/v/[code]` = voti.
 * Il codice (`Menu.shortCode`) è un alias del `reviewToken`: le rotte corte rimandano a
 * `/ospiti/[token]` e `/recensisci/[token]`, che restano valide (i link già mandati funzionano).
 * Assegnato alla creazione del menù o, per i menù vecchi, al primo link generato. Solo server.
 */
import "server-only";
import { db } from "@/lib/db";
import { getSiteUrl } from "@/lib/site-url";

/** Niente lettere e cifre che si confondono (0/o, 1/l/i): si può dettare o ricopiare a mano */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const LENGTH = 6;

export function newShortCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Codice corto del menù con questo token; lo crea se manca (riprova se il codice è già preso) */
export async function ensureShortCode(reviewToken: string): Promise<string | null> {
  const menu = await db.menu.findUnique({ where: { reviewToken }, select: { id: true, shortCode: true } });
  if (!menu) return null;
  if (menu.shortCode) return menu.shortCode;
  for (let i = 0; i < 5; i++) {
    const code = newShortCode();
    try {
      // updateMany con shortCode null: se due richieste arrivano insieme vince la prima
      const { count } = await db.menu.updateMany({ where: { id: menu.id, shortCode: null }, data: { shortCode: code } });
      if (count) return code;
      return (await db.menu.findUnique({ where: { id: menu.id }, select: { shortCode: true } }))?.shortCode ?? null;
    } catch {
      // codice già usato da un altro menù (vincolo unique): se ne prova un altro
    }
  }
  return null;
}

/** Link corti assoluti del menù; se il codice non si può assegnare, ripiega su quelli col token */
export async function guestLinks(reviewToken: string): Promise<{ code: string | null; menuUrl: string; voteUrl: string }> {
  const code = await ensureShortCode(reviewToken).catch(() => null);
  const site = getSiteUrl();
  return code
    ? { code, menuUrl: `${site}/o/${code}`, voteUrl: `${site}/v/${code}` }
    : { code: null, menuUrl: `${site}/ospiti/${reviewToken}`, voteUrl: `${site}/recensisci/${reviewToken}` };
}

/** Token del menù dato il codice corto (rotte `/o` e `/v`) */
export async function tokenForCode(code: string): Promise<string | null> {
  const menu = await db.menu.findUnique({ where: { shortCode: code.toLowerCase() }, select: { reviewToken: true } });
  return menu?.reviewToken ?? null;
}
