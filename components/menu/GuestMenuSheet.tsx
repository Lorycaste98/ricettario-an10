"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { serveLine, type GuestSheet } from "@/lib/menu-guest-card";
import { An10Logo } from "@/components/brand/An10Logo";
import { Divider, ENVELOPE, EnvelopeStamp, THEME, TopOrnament, WaxSeal, guestBackdrop } from "./guest-themes";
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

/* ───────────── immagine: la busta già aperta ───────────── */

/**
 * **Immagine PNG** del menù per gli ospiti (02/12/2026, scelta fra «busta già aperta» e «cartoncino
 * come il PDF»): senza animazione la busta che si apre non regge, quindi l'immagine mostra la scena
 * conclusa. La lettera col menù quasi tutta sfilata e appena inclinata (ceralacca e logo in cima,
 * nome, data, portate), in basso la tasca della busta del tema con logo grande, data e
 * francobollo/palloncini/alloro; ai lati della lettera l'interno scuro della busta. WhatsApp mostra
 * l'immagine intera, niente ritaglio da considerare.
 */
/** altezza della tasca della busta (bordo compreso) e quanto copre la lettera */
const POCKET = 132;
const TUCK = 70;
const BOTTOM = 18;

export function GuestMenuImage({ menu, sheet, ref }: { menu: GuestMenuInfo; sheet: GuestSheet; ref?: Ref<HTMLDivElement> }) {
  const t = THEME[sheet.theme];
  const e = ENVELOPE[sheet.theme];
  const when = serveLine(menu.date, menu.servingTime);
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
    <div ref={ref} style={{ position: "relative", width: GUEST_SHEET_W, background: guestBackdrop(sheet.theme), padding: `18px 0 ${BOTTOM}px`, color: t.ink, fontFamily: SERIF }}>
      {/* bocca della busta: l'interno più scuro che si vede ai lati della lettera */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 12 + e.pad,
          right: 12 + e.pad,
          bottom: BOTTOM + POCKET - 4,
          height: 34,
          zIndex: 0,
          background: `linear-gradient(to bottom, color-mix(in oklch, ${e.body} 70%, ${t.ink}), color-mix(in oklch, ${e.body} 85%, ${t.ink}))`,
          borderRadius: "3px 3px 0 0",
        }}
      />

      {/* lettera */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          margin: "0 36px",
          transform: "rotate(-1.6deg)",
          transformOrigin: "50% 100%",
          background: e.letter,
          padding: `30px 26px ${TUCK + 26}px`,
          textAlign: "center",
          boxShadow: "0 4px 16px rgb(40 30 20 / 0.2)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <TopOrnament theme={sheet.theme} k={0.75} />
          <span style={{ color: t.title, display: "block", margin: "2px 0 14px" }}>
            <An10Logo variant="orizzontale" title="AN10" className="h-4 w-auto" />
          </span>
          <h1
            style={{
              fontFamily: titleFont(t.titleFont),
              fontWeight: 700,
              fontSize: 32 * (t.titleScale ?? 1),
              lineHeight: 1.1,
              color: t.title,
              margin: 0,
              maxWidth: 290,
              textWrap: "balance",
            }}
          >
            {menu.name}
          </h1>
          {when && <p style={{ fontStyle: "italic", fontSize: 16, margin: "10px 0 0" }}>{when}</p>}
          {menu.description && <p style={{ fontStyle: "italic", fontSize: 15, lineHeight: 1.45, color: t.soft, margin: "8px 0 0", maxWidth: 280 }}>{menu.description}</p>}
        </div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <Divider theme={sheet.theme} k={1} color={e.rule} />
        </div>
        {sheet.courses.map((c, i) => (
          <section key={i} style={{ marginBottom: 24 }}>
            {c.name && (
              <h2 style={{ fontFamily: SANS, fontWeight: 700, fontSize: 12, letterSpacing: "0.22em", textTransform: "uppercase", color: t.course, margin: "0 0 8px" }}>
                {c.name}
              </h2>
            )}
            {dishes(c.dishes)}
          </section>
        ))}
        {sheet.loose.length > 0 && (
          <section>
            {sheet.courses.length > 0 && (
              <div style={{ display: "flex", justifyContent: "center", marginTop: -12 }}>
                <Divider theme={sheet.theme} k={0.8} color={e.rule} />
              </div>
            )}
            {dishes(sheet.loose)}
          </section>
        )}
      </div>

      {/* tasca della busta, davanti: copre il fondo della lettera */}
      <div style={{ position: "relative", zIndex: 2, margin: `-${TUCK}px 12px 0`, padding: e.pad, background: e.border, boxShadow: "0 -3px 10px rgb(40 30 20 / 0.18)" }}>
        <div style={{ position: "relative", height: POCKET - e.pad * 2, background: e.body }}>
          <div style={{ position: "absolute", left: 22, top: 20, right: 116 }}>
            <span style={{ color: t.title, display: "block" }}>
              <An10Logo variant="orizzontale" title="AN10" className="h-6 w-auto" />
            </span>
            {when && <p style={{ fontStyle: "italic", fontSize: 15, lineHeight: 1.3, margin: "12px 0 0", textWrap: "balance" }}>{when}</p>}
          </div>
          <EnvelopeStamp theme={sheet.theme} bg={e.body} />
        </div>
      </div>
    </div>
  );
}
