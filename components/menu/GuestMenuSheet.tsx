"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { serveLine, type GuestSheet } from "@/lib/menu-guest-card";
import { An10Logo } from "@/components/brand/An10Logo";
import { Divider, ENVELOPE, EnvelopeStamp, THEME, TopOrnament, guestBackdrop, postmarkDate } from "./guest-themes";
import { guestSans, guestSerif, guestTypewriter } from "./guest-fonts";

/**
 * Menù «per gli ospiti» **sul web**: la pagina pubblica `/ospiti/[token]` (il link da mandare,
 * sempre aggiornato) e l'immagine PNG (`html-to-image` in `MenuPdfButton`), **un solo componente**
 * (`GuestMenuImage`) e una sola scena: la **busta aperta** del tema in basso (logo grande, timbro
 * postale con la data in breve, francobollo/palloncini) e sopra la **lettera** col menù, dritta
 * (ceralacca, logo, nome, data con l'ora, portate).
 *
 * Storia (01–02/12/2026): «PDF in piccolo» → busta chiusa con la lettera che scorreva fuori (solo
 * il link) → scelta fra tre prove (busta, cartolina, cartoncino) → da ferma la busta che si apre non
 * reggeva, quindi l'immagine è la scena conclusa e il **link la fa vedere succedere** (`animate`):
 * il foglio piegato in tre esce dalla busta e si spiega, ~1,5 s, niente con «riduci movimento».
 * - Piatti **senza portata** in fondo, dopo un separatore, senza titolo.
 * - `cta` (es. «Vota i piatti» dopo il servizio) sotto la data e in fondo alla lettera.
 * - Caratteri da `guest-fonts.ts` (Courier Prime, EB Garamond, Inter per portate e timbro), non quelli
 *   di sistema: gli stessi del PDF, così link, immagine e PDF hanno le stesse lettere su ogni dispositivo.
 *
 * Colori della carta (esadecimali di `THEME`/`ENVELOPE`), non i token dell'app.
 */

export const GUEST_SHEET_W = 400;

const SANS = `${guestSans.style.fontFamily}, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;
const SERIF = `${guestSerif.style.fontFamily}, "Times New Roman", Times, serif`;
const titleFont = (pdfFont: string) => (pdfFont.startsWith("Courier") ? `${guestTypewriter.style.fontFamily}, "Courier New", monospace` : SERIF);

export interface GuestMenuInfo {
  name: string;
  description: string | null;
  date: string | null;
  servingTime: string | null;
  photo: string | null;
}

/**
 * Scena: lettera sopra, tasca della busta davanti in basso (copre il fondo della lettera), ai lati
 * della lettera l'interno scuro della busta. Con `animate` il foglio vero resta invisibile e al
 * suo posto tre pannelli (lo stesso foglio ritagliato in terzi, `panel`) si spiegano in 3D; a fine
 * animazione torna il foglio unico (testo selezionabile, letto una volta dai lettori di schermo).
 */
/** altezza della tasca della busta (bordo compreso) e quanto copre la lettera */
const POCKET = 132;
const TUCK = 70;
const BOTTOM = 18;
const EASE = "cubic-bezier(.22,1,.36,1)";

/** Rete di sicurezza: se il JavaScript non parte, la scena compare comunque dopo 2,5 s */
const PRE_CSS = `.gs-pre{opacity:0;animation:gs-reveal 0s linear 2.5s forwards}@keyframes gs-reveal{to{opacity:1}}`;

export function GuestMenuImage({
  menu,
  sheet,
  cta,
  animate = false,
  ref,
  style,
}: {
  menu: GuestMenuInfo;
  sheet: GuestSheet;
  /** azione per gli ospiti (es. «Vota i piatti»): sotto la data e in fondo alla lettera */
  cta?: ReactNode;
  /** pagina del link: la lettera piegata esce dalla busta e si spiega; l'immagine resta ferma */
  animate?: boolean;
  ref?: Ref<HTMLDivElement>;
  style?: CSSProperties;
}) {
  const t = THEME[sheet.theme];
  const e = ENVELOPE[sheet.theme];
  const when = serveLine(menu.date, menu.servingTime);
  const [phase, setPhase] = useState<"pre" | "run" | "done">(animate ? "pre" : "done");
  const boxRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const mouthRef = useRef<HTMLDivElement>(null);
  const pocketRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!animate) return;
    const box = boxRef.current;
    const letter = letterRef.current;
    const pocket = pocketRef.current;
    const mouth = mouthRef.current;
    const top = topRef.current;
    const bottom = bottomRef.current;
    if (!box || !letter || !pocket || !mouth || !top || !bottom || matchMedia("(prefers-reduced-motion: reduce)").matches || !letter.animate) {
      setPhase("done");
      return;
    }
    // misure nella scena finale (coordinate della scatola)
    const L = letter.offsetHeight;
    const pocketTop = pocket.offsetTop;
    const boxTop = box.getBoundingClientRect().top;
    // la busta parte dove si vede (in basso nello schermo), poi scende al suo posto
    const start = Math.min(pocketTop, Math.max(140, window.innerHeight - boxTop - POCKET - 32));
    const dy = start - pocketTop;
    // la lettera piegata (terzo centrale) parte infilata nella busta, col fondo appena sopra il fondo della tasca
    const ty = start + POCKET - 12 - (letter.offsetTop + (2 * L) / 3);
    const o = { fill: "both" as const, easing: EASE };
    const anims = [
      letter.animate([{ transform: `translateY(${ty}px)` }, { transform: "none" }], { ...o, duration: 560, delay: 150 }),
      pocket.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { ...o, duration: 640, delay: 700 }),
      mouth.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { ...o, duration: 640, delay: 700 }),
      bottom.animate([{ transform: "translateZ(1px) rotateX(180deg)" }, { transform: "rotateX(0deg)" }], { ...o, duration: 470, delay: 720 }),
      top.animate([{ transform: "translateZ(2px) rotateX(-180deg)" }, { transform: "rotateX(0deg)" }], { ...o, duration: 470, delay: 1040 }),
    ];
    setPhase("run");
    let alive = true;
    Promise.all(anims.map((a) => a.finished))
      .then(() => {
        if (!alive) return;
        setPhase("done");
        anims.forEach((a) => a.cancel());
      })
      .catch(() => {});
    return () => {
      alive = false;
      anims.forEach((a) => a.cancel());
    };
  }, [animate]);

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

  /** il foglio: una volta nella scena, tre volte (ritagliato) nei pannelli che si spiegano */
  const paper = (extra?: CSSProperties) => (
    <div style={{ background: e.letter, padding: `30px 26px ${TUCK + 26}px`, textAlign: "center", boxSizing: "border-box", ...extra }}>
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
        {cta && <div style={{ marginTop: 16 }}>{cta}</div>}
      </div>
      {menu.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- deve finire anche nell'immagine PNG (html-to-image)
        <img src={menu.photo} alt="" crossOrigin="anonymous" style={{ display: "block", width: "100%", height: 170, objectFit: "cover", margin: "20px 0 0", borderRadius: 2 }} />
      )}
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
      {cta && <div style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>{cta}</div>}
    </div>
  );

  /** pannello k (0 = in alto, 1 = centro, 2 = in basso) del foglio piegato in tre */
  const face: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };
  const panel = (k: 0 | 1 | 2, panelRef?: Ref<HTMLDivElement>) => (
    <div
      ref={panelRef}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: `${(k * 100) / 3}%`,
        height: `${100 / 3}%`,
        transformStyle: "preserve-3d",
        transformOrigin: k === 0 ? "50% 100%" : "50% 0%",
        transform: k === 0 ? "translateZ(2px) rotateX(-180deg)" : k === 2 ? "translateZ(1px) rotateX(180deg)" : undefined,
        zIndex: k === 1 ? 0 : k === 0 ? 2 : 1,
      }}
    >
      <div style={face}>
        <div style={{ position: "absolute", left: 0, right: 0, top: `-${k * 100}%`, height: "300%" }}>{paper({ height: "100%" })}</div>
      </div>
      {k !== 1 && (
        <div style={{ ...face, transform: "rotateX(180deg)", background: `color-mix(in oklch, ${e.letter} 82%, ${e.rule})`, boxShadow: "inset 0 0 0 1px rgb(40 30 20 / 0.06)" }} />
      )}
    </div>
  );

  return (
    <div
      ref={(node) => {
        boxRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      className={phase === "pre" ? "gs-pre" : undefined}
      style={{
        position: "relative",
        width: GUEST_SHEET_W,
        maxWidth: "100%",
        background: guestBackdrop(sheet.theme),
        padding: `18px 0 ${BOTTOM}px`,
        color: t.ink,
        fontFamily: SERIF,
        ...style,
      }}
    >
      {animate && <style>{PRE_CSS}</style>}

      {/* bocca della busta: l'interno più scuro che si vede ai lati della lettera */}
      <div
        ref={mouthRef}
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

      {/* lettera: il foglio vero; durante l'animazione al suo posto i tre pannelli che si spiegano */}
      <div ref={letterRef} style={{ position: "relative", zIndex: 1, margin: "0 36px" }}>
        {paper({ boxShadow: phase === "done" ? "0 4px 16px rgb(40 30 20 / 0.2)" : undefined, visibility: phase === "done" ? "visible" : "hidden" })}
        {phase !== "done" && (
          <div aria-hidden style={{ position: "absolute", inset: 0, perspective: 1400, transformStyle: "preserve-3d", pointerEvents: "none" }}>
            {panel(1)}
            {panel(2, bottomRef)}
            {panel(0, topRef)}
          </div>
        )}
      </div>

      {/* tasca della busta, davanti: copre il fondo della lettera */}
      <div
        ref={pocketRef}
        style={{ position: "relative", zIndex: 2, margin: `-${TUCK}px 12px 0`, padding: e.pad, background: e.border, boxShadow: "0 -3px 10px rgb(40 30 20 / 0.18)" }}
      >
        <div style={{ position: "relative", height: POCKET - e.pad * 2, background: e.body }}>
          <span style={{ position: "absolute", left: 24, top: "50%", transform: "translateY(-50%)", color: t.title }}>
            <An10Logo variant="orizzontale" title="AN10" className="h-7 w-auto" />
          </span>
          <EnvelopeStamp theme={sheet.theme} bg={e.body} date={postmarkDate(menu.date)} font={SANS} />
        </div>
      </div>
    </div>
  );
}
