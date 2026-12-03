import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { guestMenuByToken } from "@/lib/guest-menu";
import { serveLine } from "@/lib/menu-guest-card";
import { THEME } from "@/components/menu/guest-themes";

/**
 * Anteprima del link del menù per gli ospiti (WhatsApp, Messaggi…), 01/12/2026: il biglietto del
 * tema con **solo nome e data**, niente piatti (la sorpresa resta per la pagina). Prima si vedeva
 * l'anteprima blu generica del Ricettario. Colori esadecimali del cartoncino (`THEME`): il
 * renderer di next/og non legge oklch né le variabili. Il titolo usa Courier Prime per il Natale
 * (scaricato al volo da Google Fonts; se non arriva, il carattere di serie).
 */
export const alt = "Il menù della serata";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Courier Prime ridotto ai soli caratteri di `text` (`axis` = «wght@700» o «ital,wght@1,400») */
async function typewriter(text: string, axis: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Courier+Prime:${axis}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await guestMenuByToken(token);
  const theme = data?.sheet.theme ?? "evento";
  const t = THEME[theme];
  const name = data?.menu.name ?? "Menù";
  const when = data ? serveLine(data.menu.date, data.menu.servingTime) : null;

  // logo orizzontale nel colore del titolo del tema (il file blu con il blu sostituito)
  let logo: string | null = null;
  try {
    const svg = (await readFile(join(process.cwd(), "public/brand/an10-orizzontale-blu.svg"), "utf8")).replaceAll("#0A7EA4", t.title);
    logo = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  } catch {
    logo = null;
  }
  // titolo in grassetto, data in corsivo: due ritagli, così nella data non si mescolano i caratteri
  const isMono = t.titleFont.startsWith("Courier");
  const [mono, monoItalic] = isMono ? await Promise.all([typewriter(name, "wght@700"), when ? typewriter(when, "ital,wght@1,400") : null]) : [null, null];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: theme === "natale" ? 22 : 0,
          // Natale: bordo a righe come il cartoncino
          backgroundColor: t.bg,
          backgroundImage: theme === "natale" ? `repeating-linear-gradient(-45deg, ${t.frame} 0px, ${t.frame} 16px, #fbf5ea 16px, #fbf5ea 32px)` : undefined,
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: t.bg,
            border: `3px solid ${t.frame}`,
            boxShadow: `inset 0 0 0 10px ${t.bg}, inset 0 0 0 12px ${t.frameIn}`,
            padding: "0 90px",
            textAlign: "center",
          }}
        >
          {logo && <img src={logo} width={183} height={60} alt="" style={{ marginBottom: 36 }} />}
          <div
            style={{
              fontFamily: mono ? "Courier Prime" : "serif",
              fontWeight: 700,
              fontSize: name.length > 28 ? 62 : 76,
              lineHeight: 1.1,
              color: t.title,
            }}
          >
            {name}
          </div>
          {when && (
            <div style={{ marginTop: 28, fontSize: 38, fontStyle: "italic", fontFamily: monoItalic ? "Courier Prime Italic" : "serif", color: t.ink }}>{when}</div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        ...(mono ? [{ name: "Courier Prime", data: mono, weight: 700 as const, style: "normal" as const }] : []),
        ...(monoItalic ? [{ name: "Courier Prime Italic", data: monoItalic, weight: 400 as const, style: "italic" as const }] : []),
      ],
    }
  );
}
