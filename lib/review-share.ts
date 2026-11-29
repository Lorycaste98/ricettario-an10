/**
 * Link e QR delle recensioni ospiti di un menù (`/recensisci/[token]`), per la finestra 13.5
 * (`ShareReviewLink`): dettaglio menù e «Link voti» della scheda del prossimo servizio. Solo server.
 */
import "server-only";
import QRCode from "qrcode";
import { getSiteUrl } from "@/lib/site-url";

export async function reviewShare(token: string | null | undefined): Promise<{ url: string; qrDataUrl: string } | null> {
  if (!token) return null;
  const url = `${getSiteUrl()}/recensisci/${token}`;
  return { url, qrDataUrl: await QRCode.toDataURL(url, { margin: 1, width: 400 }) };
}
