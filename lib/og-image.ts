import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Pezzi comuni delle **anteprime dei link** (`opengraph-image.tsx` di vetrina, ricetta, menù,
 * menù degli ospiti; 02/12/2026). Colori in esadecimale ricavati dai token: il renderer di next/og
 * non legge oklch né le variabili CSS.
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG = {
  blu950: "#0a2530",
  blu800: "#074f67",
  blu150: "#d3e5ec",
  blu100: "#e3f1f7",
  blu50: "#f4f9fb",
  grigio: "#4f6b77",
  areaMenu: "#914a8c",
};

/** Logo di `public/brand/` come data URL (le maschere SVG le disegna resvg); null se manca */
export async function ogLogo(file: string): Promise<string | null> {
  try {
    const svg = await readFile(join(process.cwd(), "public/brand", file));
    return `data:image/svg+xml;base64,${svg.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Foto per l'anteprima: solo da Cloudinary, ritagliata quadrata e convertita in JPG (il renderer
 * non legge WebP/HEIC; un formato che non sa leggere farebbe fallire tutta l'immagine).
 */
export function ogPhoto(url: string | null, side = 520): string | null {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) return null;
  return url.replace("/upload/", `/upload/c_fill,g_auto,w_${side},h_${side},f_jpg,q_auto/`);
}

async function interSubset(weight: 400 | 800, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Inter:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 800; style: "normal" };

/**
 * Caratteri delle anteprime: il renderer ha solo un peso di serie. Inter da Google Fonts, ridotto
 * ai soli caratteri usati: 800 per i titoli (`InterBold`), 400 per le righe sotto (`InterText`).
 * Due nomi diversi perché il renderer, con un solo carattere caricato, lo usa anche per le lettere
 * delle altre righe e le mescola. Se non arrivano si resta sul carattere di serie.
 */
export async function ogFonts(boldText: string, regularText: string): Promise<{ fonts: OgFont[]; bold?: string; text?: string }> {
  const [b, r] = await Promise.all([interSubset(800, boldText), interSubset(400, regularText)]);
  const fonts: OgFont[] = [];
  if (b) fonts.push({ name: "InterBold", data: b, weight: 800, style: "normal" });
  if (r) fonts.push({ name: "InterText", data: r, weight: 400, style: "normal" });
  return { fonts, bold: b ? "InterBold" : undefined, text: r ? "InterText" : undefined };
}
