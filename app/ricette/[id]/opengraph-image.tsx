import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { formatMinutes, formatServings } from "@/lib/types";
import { OG, OG_SIZE, ogFonts, ogLogo, ogPhoto } from "@/lib/og-image";
import SiteImage from "@/app/opengraph-image";

/**
 * Anteprima del link di una ricetta (02/12/2026): sulla «tovaglia» blu chiara il piatto tondo con la
 * foto (come la card della libreria), accanto logo, nome, tempo e porzioni, prima categoria.
 * Ricette non pronte o veloci: l'anteprima generica del sito (niente dati di ciò che non è pubblico).
 */
export const alt = "Una ricetta del Ricettario AN10";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const recipe = await db.recipe
    .findUnique({
      where: { id: Number(id) || 0 },
      select: {
        name: true,
        photo: true,
        published: true,
        quick: true,
        prep: true,
        cook: true,
        servings: true,
        servingsUnit: true,
        categories: { take: 1, select: { category: { select: { name: true, color: true } } } },
      },
    })
    .catch(() => null);
  if (!recipe || !recipe.published || recipe.quick) return SiteImage();

  const logo = await ogLogo("an10-orizzontale-blu.svg");
  const symbol = await ogLogo("an10-simbolo-blu.svg");
  const photo = ogPhoto(recipe.photo);
  const time = formatMinutes((recipe.prep ?? 0) + (recipe.cook ?? 0));
  const meta = [time && `Pronta in ${time}`, recipe.servings ? formatServings(recipe.servings, recipe.servingsUnit) : ""].filter(Boolean).join(" · ");
  const cat = recipe.categories[0]?.category;
  const long = recipe.name.length > 34;
  const f = await ogFonts(recipe.name + (cat?.name ?? ""), meta);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 64, padding: "0 80px", background: OG.blu100 }}>
        {/* piatto tondo: bordo bianco e ombra come nella card 8.1 */}
        <div
          style={{
            width: 440,
            height: 440,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 9999,
            background: "#ffffff",
            border: "16px solid #ffffff",
            boxShadow: "0 24px 50px -18px rgba(10,37,48,0.45)",
            overflow: "hidden",
          }}
        >
          {photo ? (
            <img src={photo} width={408} height={408} alt="" style={{ borderRadius: 9999, objectFit: "cover" }} />
          ) : symbol ? (
            <img src={symbol} width={190} height={190} alt="" />
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          {logo && <img src={logo} width={134} height={44} alt="" style={{ marginBottom: 34 }} />}
          <div style={{ fontSize: long ? 56 : 68, fontFamily: f.bold, fontWeight: 800, lineHeight: 1.08, color: OG.blu950, letterSpacing: -1 }}>{recipe.name}</div>
          {meta && <div style={{ marginTop: 26, fontSize: 32, fontFamily: f.text, color: OG.grigio }}>{meta}</div>}
          {cat && (
            <div style={{ display: "flex", marginTop: 26 }}>
              <div style={{ padding: "8px 18px", borderRadius: 12, fontSize: 26, fontFamily: f.bold, fontWeight: 800, background: "#ffffff", color: OG.blu800, border: `2px solid ${cat.color}` }}>
                {cat.name}
              </div>
            </div>
          )}
        </div>
      </div>
    ),
    { ...size, fonts: f.fonts }
  );
}
