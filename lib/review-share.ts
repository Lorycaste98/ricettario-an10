/**
 * Link e QR delle recensioni ospiti di un menù (`/v/[code]` → `/recensisci/[token]`), per la finestra 13.5
 * (`ShareReviewLink`): dettaglio menù e «Link voti» della scheda del prossimo servizio. Solo server.
 */
import "server-only";
import QRCode from "qrcode";
import { guestLinks } from "@/lib/short-code";

export async function reviewShare(token: string | null | undefined): Promise<{ url: string; qrDataUrl: string } | null> {
  if (!token) return null;
  // link corto `/v/[code]` (lib/short-code.ts): più leggibile in chat e QR meno fitto
  const url = (await guestLinks(token)).voteUrl;
  return { url, qrDataUrl: await QRCode.toDataURL(url, { margin: 1, width: 400 }) };
}
