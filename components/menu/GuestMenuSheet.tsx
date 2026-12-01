"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { serveLine, type GuestSheet } from "@/lib/menu-guest-card";
import { An10Logo } from "@/components/brand/An10Logo";
import { Divider, ENVELOPE, EnvelopeStamp, THEME, WaxSeal, guestBackdrop } from "./guest-themes";
import { Svg } from "./guest-svg";
import { guestSerif, guestTypewriter } from "./guest-fonts";

/**
 * Menù «per gli ospiti» **sul web**: la pagina pubblica `/ospiti/[token]` (il link da mandare,
 * sempre aggiornato) e l'immagine PNG, fotografata da questo stesso componente (`html-to-image`
 * in `MenuPdfButton`).
 *
 * **Busta e lettera** (scelta il 01/12/2026 fra tre prove su `/prova-ospiti`): il PDF è un foglio
 * da tavola, qui si guarda al telefono, e su WhatsApp si vede prima solo la parte alta. Quindi in
 * cima la **busta** (bordo del tema, mittente AN10, francobollo/palloncini/alloro, il nome della cena
 * e la data scritti come un indirizzo): da sola dice «sei invitato». Sotto esce la **lettera**
 * con le portate; la ceralacca del tema sulla giuntura.
 * - `animate` (solo la pagina del link): la lettera esce da sotto la busta, poi si posa la
 *   ceralacca e si stampa il timbro. Niente con «riduci movimento». L'immagine è lo stato finale.
 * - Piatti **senza portata** in fondo, dopo un separatore, senza titolo.
 * - `cta` (es. «Vota i piatti» dopo il servizio) sulla busta sotto la data e in fondo alla lettera.
 * - Caratteri da `guest-fonts.ts` (Courier Prime, EB Garamond), non quelli di sistema.
 *
 * Colori della carta (esadecimali di `THEME`/`ENVELOPE`), non i token dell'app.
 */

export const GUEST_SHEET_W = 400;

const SANS = 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const SERIF = `${guestSerif.style.fontFamily}, "Times New Roman", Times, serif`;
const titleFont = (pdfFont: string) => (pdfFont.startsWith("Courier") ? `${guestTypewriter.style.fontFamily}, "Courier New", monospace` : SERIF);

const MOTION = `
@media (prefers-reduced-motion: no-preference) {
  .gs-anim .gs-letter { animation: gs-letter 1100ms cubic-bezier(.22,1,.36,1) 350ms both; }
  .gs-anim .gs-seal { animation: gs-press 420ms cubic-bezier(.3,1.4,.5,1) 1250ms both; }
  .gs-anim .gs-postmark { animation: gs-stamp 380ms cubic-bezier(.3,1.4,.5,1) 700ms both; }
}
@keyframes gs-letter { from { transform: translateY(-62%); } to { transform: none; } }
@keyframes gs-press { from { transform: scale(1.5); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes gs-stamp { from { transform: scale(1.7) rotate(-14deg); opacity: 0; } to { transform: none; opacity: 1; } }
`;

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
  animate = false,
  ref,
  style,
}: {
  menu: GuestMenuInfo;
  sheet: GuestSheet;
  /** azione per gli ospiti (es. «Vota i piatti»): sulla busta e in fondo alla lettera */
  cta?: ReactNode;
  /** animazione d'arrivo (pagina del link); l'immagine resta ferma */
  animate?: boolean;
  ref?: Ref<HTMLDivElement>;
  style?: CSSProperties;
}) {
  const t = THEME[sheet.theme];
  const e = ENVELOPE[sheet.theme];
  const when = serveLine(menu.date, menu.servingTime);
  const addressLine: CSSProperties = { borderBottom: `1px solid ${e.rule}`, paddingBottom: 6, marginBottom: 10 };
  const dishes = (list: string[]) => (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {list.map((d, j) => (
        <li key={j} style={{ fontSize: 19, lineHeight: 1.3, margin: "0 0 4px", textWrap: "balance" }}>
          {d}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      ref={ref}
      className={animate ? "gs-anim" : undefined}
      style={{
        width: GUEST_SHEET_W,
        maxWidth: "100%",
        // fondo appena più scuro della carta: tiene insieme busta e lettera nell'immagine
        background: guestBackdrop(sheet.theme),
        padding: "14px 0 18px",
        color: t.ink,
        fontFamily: SERIF,
        ...style,
      }}
    >
      {animate && <style>{MOTION}</style>}

      {/* busta: bordo del tema, mittente, francobollo, destinatario = nome e data */}
      <div style={{ position: "relative", zIndex: 2, margin: "0 12px", padding: e.pad, background: e.border, boxShadow: "0 6px 18px rgb(40 30 20 / 0.22)" }}>
        <div style={{ position: "relative", background: e.body, padding: "22px 24px 56px", minHeight: 300 }}>
          <span style={{ color: t.title, display: "block" }}>
            <An10Logo variant="orizzontale" title="AN10" className="h-3.5 w-auto" />
          </span>
          <EnvelopeStamp theme={sheet.theme} bg={e.body} />
          <div style={{ marginTop: 92, paddingLeft: 30 }}>
            <h1
              style={{
                ...addressLine,
                fontFamily: titleFont(t.titleFont),
                fontWeight: 700,
                fontSize: 32 * (t.titleScale ?? 1),
                lineHeight: 1.1,
                color: t.title,
                margin: "0 0 10px",
                textWrap: "balance",
                overflowWrap: "anywhere",
              }}
            >
              {menu.name}
            </h1>
            {when && <p style={{ ...addressLine, fontStyle: "italic", fontSize: 17, margin: "0 0 10px" }}>{when}</p>}
            {cta && <div style={{ marginTop: 16 }}>{cta}</div>}
          </div>
        </div>
      </div>

      {/* ceralacca sulla giuntura */}
      <div style={{ position: "relative", zIndex: 3, height: 0, display: "flex", justifyContent: "center" }}>
        <Svg width={64} height={64} viewBox="0 0 64 64" style={{ marginTop: -38 }}>
          <g className="gs-seal" style={{ transformOrigin: "32px 32px" }}>
            <WaxSeal x={32} y={32} r={26} color={e.seal} dark={e.sealDark} light={e.sealLight} />
          </g>
        </Svg>
      </div>

      {/* lettera che esce da sotto la busta */}
      <div style={{ position: "relative", zIndex: 1, overflow: "hidden", margin: "-46px 24px 0", paddingTop: 46 }}>
        <div className="gs-letter" style={{ background: e.letter, padding: "44px 28px 28px", textAlign: "center", boxShadow: "0 4px 14px rgb(40 30 20 / 0.18)" }}>
          {menu.description && (
            <p style={{ fontStyle: "italic", fontSize: 15, lineHeight: 1.45, color: t.soft, margin: "0 auto 22px", maxWidth: 290 }}>{menu.description}</p>
          )}
          {menu.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- deve finire anche nell'immagine PNG (html-to-image)
            <img
              src={menu.photo}
              alt=""
              crossOrigin="anonymous"
              style={{ display: "block", width: "100%", height: 180, objectFit: "cover", margin: "0 0 24px", borderRadius: 2 }}
            />
          )}

          {sheet.courses.map((c, i) => (
            <section key={i} style={{ marginBottom: 26 }}>
              {c.name && (
                <h2 style={{ fontFamily: SANS, fontWeight: 700, fontSize: 12, letterSpacing: "0.22em", textTransform: "uppercase", color: t.course, margin: "0 0 8px" }}>
                  {c.name}
                </h2>
              )}
              {dishes(c.dishes)}
            </section>
          ))}

          {/* senza portata: in fondo, staccati da un separatore, senza titolo */}
          {sheet.loose.length > 0 && (
            <section style={{ marginBottom: 20 }}>
              {sheet.courses.length > 0 && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: -14 }}>
                  <Divider theme={sheet.theme} k={0.8} color={e.rule} />
                </div>
              )}
              {dishes(sheet.loose)}
            </section>
          )}

          <div style={{ display: "flex", justifyContent: "center" }}>
            <Divider theme={sheet.theme} k={1} color={e.rule} />
          </div>
          {cta && <div style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>{cta}</div>}
        </div>
      </div>
    </div>
  );
}
