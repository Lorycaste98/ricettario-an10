"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { serveLine, type GuestSheet } from "@/lib/menu-guest-card";
import { An10Logo } from "@/components/brand/An10Logo";
import { Divider, THEME, TopOrnament, WebSheetDecor } from "./guest-themes";
import { guestSerif, guestTypewriter } from "./guest-fonts";

/**
 * Menù «per gli ospiti» **sul web**: la pagina pubblica `/ospiti/[token]` (il link da mandare,
 * sempre aggiornato) e l'immagine PNG, fotografata da questo stesso componente (`html-to-image`
 * in `MenuPdfButton`).
 *
 * Rifatto il 01/12/2026 dopo la critica di Impeccable come **il PDF in piccolo**
 * (`GuestMenuPdfDocument`): cartoncino del tema con la cornice (a righe per Natale) e i doppi
 * filetti, decori agli angoli (`WebSheetDecor`), tutto centrato; in cima l'ornamento del tema, il
 * logo e il nome della cena nel colore del titolo, poi i piatti per portata. Prima era una fascia
 * colorata con una lista a sinistra: sembrava una pagina d'app, non un menù.
 * - I piatti **senza portata** vanno **in fondo**, dopo un separatore, senza titolo: in cima
 *   sembravano il primo servizio (e sono ciò che WhatsApp mostra nell'anteprima).
 * - `cta` (es. «Vota i piatti» dopo il servizio) compare sotto l'intestazione e in fondo.
 * - Caratteri da `guest-fonts.ts` (Courier Prime, EB Garamond), non quelli di sistema.
 *
 * Colori del cartoncino (esadecimali di `THEME`), non i token dell'app.
 */

export const GUEST_SHEET_W = 400;

const SANS = 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const SERIF = `${guestSerif.style.fontFamily}, "Times New Roman", Times, serif`;
const titleFont = (pdfFont: string) => (pdfFont.startsWith("Courier") ? `${guestTypewriter.style.fontFamily}, "Courier New", monospace` : SERIF);

export interface GuestMenuInfo {
  name: string;
  description: string | null;
  date: string | null;
  servingTime: string | null;
  photo: string | null;
}

export function GuestMenuSheet({
  menu,
  sheet,
  cta,
  ref,
  style,
}: {
  menu: GuestMenuInfo;
  sheet: GuestSheet;
  /** azione per gli ospiti (es. «Vota i piatti»): sotto l'intestazione e in fondo */
  cta?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  style?: CSSProperties;
}) {
  const t = THEME[sheet.theme];
  const when = serveLine(menu.date, menu.servingTime);
  const striped = sheet.theme === "natale";
  const dish: CSSProperties = { fontSize: 19, lineHeight: 1.3, margin: "0 0 4px", textWrap: "balance" };
  const dishes = (list: string[]) => (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {list.map((d, j) => (
        <li key={j} style={dish}>
          {d}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      ref={ref}
      style={{
        width: GUEST_SHEET_W,
        maxWidth: "100%",
        // Natale: la cornice a righe «bastoncino di zucchero» del PDF, qui come bordo del foglio
        padding: striped ? 9 : 0,
        background: striped ? `repeating-linear-gradient(-45deg, ${t.frame} 0 6px, #fbf5ea 6px 12px)` : t.bg,
        ...style,
      }}
    >
      <div style={{ position: "relative", background: t.bg, color: t.ink, fontFamily: SERIF, textAlign: "center", overflow: "hidden" }}>
        {/* doppio filetto come nel PDF */}
        <div aria-hidden style={{ position: "absolute", inset: 8, border: `1.2px solid ${t.frame}`, pointerEvents: "none" }} />
        <div aria-hidden style={{ position: "absolute", inset: 12, border: `0.6px solid ${t.frameIn}`, pointerEvents: "none" }} />
        <WebSheetDecor theme={sheet.theme} />

        <div style={{ position: "relative", padding: `${sheet.theme === "compleanno" ? 66 : 34}px 36px 76px` }}>
          <header style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <TopOrnament theme={sheet.theme} k={0.8} />
            <span style={{ color: t.title, display: "block", marginBottom: 16 }}>
              <An10Logo variant="orizzontale" title="AN10" className="h-4 w-auto" />
            </span>
            <h1
              style={{
                fontFamily: titleFont(t.titleFont),
                fontWeight: 700,
                fontSize: 34 * (t.titleScale ?? 1),
                lineHeight: 1.12,
                color: t.title,
                margin: 0,
                maxWidth: 300,
                textWrap: "balance",
                overflowWrap: "anywhere",
              }}
            >
              {menu.name}
            </h1>
            {when && <p style={{ fontStyle: "italic", fontSize: 16, color: t.ink, margin: "10px 0 0" }}>{when}</p>}
            {menu.description && (
              <p style={{ fontStyle: "italic", fontSize: 15, lineHeight: 1.45, color: t.soft, margin: "8px 0 0", maxWidth: 290 }}>{menu.description}</p>
            )}
            {cta && <div style={{ marginTop: 16 }}>{cta}</div>}
          </header>

          {menu.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- deve finire anche nell'immagine PNG (html-to-image)
            <img
              src={menu.photo}
              alt=""
              crossOrigin="anonymous"
              style={{ display: "block", width: "100%", height: 190, objectFit: "cover", marginTop: 22, borderRadius: 3, border: `0.6px solid ${t.frameIn}` }}
            />
          )}

          <div style={{ display: "flex", justifyContent: "center" }}>
            <Divider theme={sheet.theme} k={1} color={t.frameIn} />
          </div>

          {sheet.courses.map((c, i) => (
            <section key={i} style={{ marginBottom: 28 }}>
              {c.name && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 10 }}>
                  <span aria-hidden style={{ width: 20, height: 1, background: t.frameIn }} />
                  <h2 style={{ fontFamily: SANS, fontWeight: 700, fontSize: 12, letterSpacing: "0.25em", textTransform: "uppercase", color: t.course, margin: 0 }}>
                    {c.name}
                  </h2>
                  <span aria-hidden style={{ width: 20, height: 1, background: t.frameIn }} />
                </div>
              )}
              {dishes(c.dishes)}
            </section>
          ))}

          {/* senza portata: in fondo, staccati da un separatore, senza titolo */}
          {sheet.loose.length > 0 && (
            <section>
              {sheet.courses.length > 0 && (
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <Divider theme={sheet.theme} k={0.8} color={t.frameIn} />
                </div>
              )}
              {dishes(sheet.loose)}
            </section>
          )}

          {cta && <div style={{ marginTop: 28, display: "flex", justifyContent: "center" }}>{cta}</div>}
        </div>
      </div>
    </div>
  );
}
