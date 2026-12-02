import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { OG, OG_SIZE, ogFonts, ogLogo } from "@/lib/og-image";
import SiteImage from "@/app/opengraph-image";

/**
 * Anteprima del link di un menù (02/12/2026): il biglietto del calendario 8.12 (giorno della
 * settimana sulla fascia del colore dei menù, giorno, mese) accanto a logo, nome, data con l'ora e
 * numero di piatti. Menù non pronti: l'anteprima generica del sito. Date nel fuso Europe/Rome.
 */
export const alt = "Un menù del Ricettario AN10";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const menu = await db.menu
    .findUnique({
      where: { id: Number(id) || 0 },
      select: { name: true, date: true, servingTime: true, published: true, people: true, _count: { select: { recipes: true } } },
    })
    .catch(() => null);
  if (!menu || !menu.published) return SiteImage();

  const logo = await ogLogo("an10-orizzontale-blu.svg");
  const fmt = (o: Intl.DateTimeFormatOptions) => (menu.date ? new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...o }).format(menu.date) : "");
  const weekday = fmt({ weekday: "short" }).replace(".", "").toUpperCase();
  const day = fmt({ day: "numeric" });
  const month = fmt({ month: "short" }).replace(".", "").toUpperCase();
  const when = [fmt({ weekday: "long", day: "numeric", month: "long" }), menu.servingTime && `ore ${menu.servingTime}`].filter(Boolean).join(" · ");
  const n = menu._count.recipes;
  const meta = [`${n} ${n === 1 ? "piatto" : "piatti"}`, menu.people && `${menu.people} persone`].filter(Boolean).join(" · ");
  const f = await ogFonts(menu.name + weekday + day + month, when + meta);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 70, padding: "0 90px", background: OG.blu100 }}>
        {menu.date && (
          <div
            style={{
              width: 300,
              flexShrink: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              borderRadius: 34,
              overflow: "hidden",
              background: "#ffffff",
              boxShadow: "0 24px 50px -18px rgba(10,37,48,0.45)",
            }}
          >
            <div style={{ width: "100%", display: "flex", justifyContent: "center", padding: "18px 0", background: OG.areaMenu, color: "#ffffff", fontSize: 40, fontFamily: f.bold, fontWeight: 800, letterSpacing: 6 }}>
              {weekday}
            </div>
            <div style={{ fontSize: 170, fontFamily: f.bold, fontWeight: 800, lineHeight: 1, color: OG.blu950, marginTop: 18 }}>{day}</div>
            <div style={{ fontSize: 40, fontFamily: f.bold, fontWeight: 800, color: OG.grigio, margin: "8px 0 28px", letterSpacing: 4 }}>{month}</div>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          {logo && <img src={logo} width={134} height={44} alt="" style={{ marginBottom: 34 }} />}
          <div style={{ fontSize: menu.name.length > 30 ? 58 : 70, fontFamily: f.bold, fontWeight: 800, lineHeight: 1.08, color: OG.blu950, letterSpacing: -1 }}>{menu.name}</div>
          {when && <div style={{ marginTop: 24, fontSize: 34, fontFamily: f.text, color: OG.blu800 }}>{when}</div>}
          <div style={{ marginTop: 12, fontSize: 30, fontFamily: f.text, color: OG.grigio }}>{meta}</div>
        </div>
      </div>
    ),
    { ...size, fonts: f.fonts }
  );
}
