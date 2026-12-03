import { Courier_Prime, EB_Garamond } from "next/font/google";

/**
 * Caratteri del menù per gli ospiti **sul web** (pagina `/ospiti/[token]` e immagine PNG), dal
 * 01/12/2026: prima erano «Courier New» e «Times» di sistema, che su Android non ci sono (si
 * ripiegava sul monospace generico e il titolo perdeva l'effetto macchina da scrivere).
 * Ospitati da next/font (nessuna richiesta a Google dal browser): `html-to-image` li incorpora
 * nell'immagine leggendo i loro @font-face. Il PDF resta sui caratteri di react-pdf.
 */
export const guestTypewriter = Courier_Prime({ subsets: ["latin"], weight: ["700"], display: "swap" });
export const guestSerif = EB_Garamond({ subsets: ["latin"], weight: ["400", "600", "700"], style: ["normal", "italic"], display: "swap" });
