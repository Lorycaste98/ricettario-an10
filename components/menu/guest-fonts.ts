import { Courier_Prime, EB_Garamond, Inter } from "next/font/google";

/**
 * Caratteri del menù per gli ospiti **sul web** (pagina `/ospiti/[token]` e immagine PNG), dal
 * 01/12/2026: prima erano «Courier New» e «Times» di sistema, che su Android non ci sono (si
 * ripiegava sul monospace generico e il titolo perdeva l'effetto macchina da scrivere).
 * Ospitati da next/font (nessuna richiesta a Google dal browser): `html-to-image` li incorpora
 * nell'immagine leggendo i loro @font-face. Il PDF usa gli stessi caratteri, ma da file TTF in
 * `public/fonts/ospiti/` (react-pdf non legge i @font-face): vedi `GuestMenuPdfDocument.tsx`.
 */
export const guestTypewriter = Courier_Prime({ subsets: ["latin"], weight: ["700"], display: "swap" });
export const guestSerif = EB_Garamond({ subsets: ["latin"], weight: ["400", "600", "700"], style: ["normal", "italic"], display: "swap" });
/** Nomi delle portate e scritte del timbro postale (14/12/2026; prima il carattere di sistema, diverso su ogni telefono) */
export const guestSans = Inter({ subsets: ["latin"], weight: ["600", "700"], display: "swap" });
