import { Document, Page, View, Text, Image, StyleSheet, Font, Svg, G, Path, Circle, Ellipse, Line, Polygon, Rect } from "@react-pdf/renderer";
import { SvgShapesContext, type SvgShapes } from "./guest-svg";
import { serveLine, type GuestSheet } from "@/lib/menu-guest-card";
import { stripUnsupported } from "@/lib/guest-charset";
import type { MenuPdfMeta } from "./MenuPdfDocument";
import { Divider, SheetDecor, THEME, TopOrnament } from "./guest-themes";

/**
 * PDF «Per gli ospiti»: il cartoncino del menù da mettere in tavola o mandare ad amici e parenti.
 * Solo nome, data e ora, descrizione e i piatti divisi per portata (veloci e voci scritte a mano
 * comprese): niente ingredienti, passi, costi né note private.
 *
 * Il **tema** (`GuestSheet.theme`: Natale in cinque stili, Compleanno, Evento) sceglie colori, fondo e decori
 * (`guest-themes.tsx`, forme date da `PDF_SHAPES`). Solo **A4** (27/11/2026: A5 e Telefono tolti;
 * per il telefono ci sono immagine e link, `GuestMenuImage`): cartoncino da stampare, tutto
 * centrato dentro una doppia cornice, decori lungo i bordi; in cima l'ornamento del tema e il logo
 * AN10 nel colore del titolo (una volta sola, niente piede); nomi dei piatti in EB Garamond. Le
 * misure si stringono se i piatti sono tanti.
 *
 * **Caratteri inclusi nel file** (14/12/2026): prima erano i caratteri di serie del PDF (Times,
 * Courier, Helvetica), che non stanno nel file: ogni lettore li sostituisce con un suo carattere
 * e su alcuni telefoni il «·» fra data e ora usciva come un quadratino. Ora sono gli stessi della
 * pagina web (`guest-fonts.ts`): EB Garamond, Courier Prime per il titolo di Natale, Inter per i
 * nomi delle portate. File in `public/fonts/ospiti/`, ridotti ai caratteri latini da
 * `docs/design/fonts/build-guest-pdf-fonts.mjs` (~60 KB l'uno, scaricati solo all'export);
 * react-pdf mette nel PDF solo le lettere usate (~15 KB in più). Un carattere fuori da quei file
 * (greco, emoji…) sparirebbe o uscirebbe come segni sbagliati: i form e le API non lo lasciano
 * salvare (`lib/guest-charset.ts`) e qui `stripUnsupported` toglie quelli dei dati più vecchi.
 */

const SERIF = "GuestSerif";
const TYPEWRITER = "GuestTypewriter";
const SANS = "GuestSans";

const fontUrl = (file: string) => `${typeof window === "undefined" ? "" : window.location.origin}/fonts/ospiti/${file}`;

Font.register({
  family: SERIF,
  fonts: [
    { src: fontUrl("eb-garamond-400.ttf") },
    { src: fontUrl("eb-garamond-400-italic.ttf"), fontStyle: "italic" },
    { src: fontUrl("eb-garamond-700.ttf"), fontWeight: 700 },
  ],
});
Font.register({ family: TYPEWRITER, fonts: [{ src: fontUrl("courier-prime-700.ttf"), fontWeight: 700 }] });
Font.register({ family: SANS, fonts: [{ src: fontUrl("inter-700.ttf"), fontWeight: 700 }] });

/** Il titolo del tema (`ThemeStyle.titleFont`, nomi dei caratteri di serie) nei caratteri inclusi */
const titleFont = (name: string) => ({ fontFamily: name.startsWith("Courier") ? TYPEWRITER : SERIF, fontWeight: 700 as const });

export function GuestMenuPdfDocument({
  menu,
  sheet,
  logo,
}: {
  menu: MenuPdfMeta;
  sheet: GuestSheet;
  /** logo orizzontale nel colore del tema */
  logo?: string;
}) {
  return (
    <SvgShapesContext value={PDF_SHAPES}>
    <Document title={menu.name} author="Ricettario AN10">
      <SheetPage menu={menu} sheet={sheet} logo={logo} />
    </Document>
    </SvgShapesContext>
  );
}

/** I decori (`guest-themes.tsx`) disegnati con le forme di react-pdf */
const PDF_SHAPES: SvgShapes = { Svg, G, Path, Circle, Ellipse, Line, Polygon, Rect };

/* ───────────── A4 ───────────── */

const PAGE = { w: 595.28, h: 841.89 } as const;

function SheetPage({ menu, sheet, logo }: { menu: MenuPdfMeta; sheet: GuestSheet; logo?: string }) {
  const { w: W, h: H } = PAGE;
  // scala delle misure (era < 1 per l'A5, tolto): i decori la ricevono ancora
  const k = 1;
  const t = THEME[sheet.theme];
  const when = serveLine(menu.date, menu.servingTime);
  // Il festone del compleanno occupa la fascia in alto, i palloncini gli angoli in basso
  const padTop = (t.padTop ?? 70) * k;
  const padBottom = (t.padBottom ?? 70) * k;

  // Altezza stimata (a scala 1) per stringere le portate se non ci stanno in una pagina
  const titleLines = Math.ceil(menu.name.length / 22);
  const descLines = menu.description ? Math.ceil(menu.description.length / 60) : 0;
  const header = 62 + 36 + titleLines * 38 + (when ? 26 : 0) + descLines * 17 + 52;
  const dishes = sheet.loose.length + sheet.courses.reduce((s, c) => s + c.dishes.length, 0);
  const body = dishes * 25 + sheet.courses.length * 52 + (sheet.loose.length ? 26 : 0);
  const avail = (H - padTop - padBottom) / k - 40;
  const s = Math.max(0.6, Math.min(1, (avail - header) / Math.max(body, 1)));

  const st = StyleSheet.create({
    page: {
      paddingTop: padTop,
      paddingBottom: padBottom,
      paddingHorizontal: 64 * k,
      fontFamily: SERIF,
      color: t.ink,
      backgroundColor: t.bg,
    },
    frame: { position: "absolute", top: 20 * k, left: 20 * k, right: 20 * k, bottom: 20 * k, borderWidth: 1.4 * k, borderColor: t.frame },
    frameIn: { position: "absolute", top: 25 * k, left: 25 * k, right: 25 * k, bottom: 25 * k, borderWidth: 0.6 * k, borderColor: t.frameIn },
    body: { flexGrow: 1, justifyContent: "center", alignItems: "center" },
    title: { ...titleFont(t.titleFont), fontSize: 32 * k * (t.titleScale ?? 1), lineHeight: 1.15, textAlign: "center", color: t.title, maxWidth: 420 * k },
    when: { fontFamily: SERIF, fontStyle: "italic", fontSize: 14 * k, color: t.ink, marginTop: 10 * k, textAlign: "center" },
    desc: { fontFamily: SERIF, fontStyle: "italic", fontSize: 12.5 * k, lineHeight: 1.45, color: t.soft, marginTop: 8 * k, textAlign: "center", maxWidth: 380 * k },
    course: { alignItems: "center", marginBottom: 22 * k * s },
    courseName: {
      fontFamily: SANS,
      fontWeight: 700,
      fontSize: 9 * k * Math.max(s, 0.8),
      letterSpacing: 3 * k,
      textTransform: "uppercase",
      color: t.course,
      marginBottom: 8 * k * s,
    },
    dish: { fontFamily: SERIF, fontSize: 16.5 * k * s, lineHeight: 1.3, textAlign: "center", marginBottom: 5 * k * s, maxWidth: 360 * k },
    // logo orizzontale (720×236)
    logo: { width: 73 * k, height: 24 * k, marginBottom: 16 * k },
  });

  // senza portata in fondo, senza titolo (01/12/2026): in cima sembravano il primo servizio
  const allCourses = [...sheet.courses, ...(sheet.loose.length ? [{ name: "", dishes: sheet.loose }] : [])];

  return (
    <Page size="A4" style={st.page}>
      <SheetDecor theme={sheet.theme} W={W} H={H} k={k} />
      <View style={st.frame} fixed />
      <View style={st.frameIn} fixed />
      <View style={st.body}>
        <TopOrnament theme={sheet.theme} k={k} />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- componente PDF di react-pdf */}
        {logo && <Image src={logo} style={st.logo} />}
        <Text style={st.title}>{stripUnsupported(menu.name)}</Text>
        {when ? <Text style={st.when}>{when}</Text> : null}
        {menu.description ? <Text style={st.desc}>{stripUnsupported(menu.description)}</Text> : null}
        <Divider theme={sheet.theme} k={k} color={t.frameIn} />
        {allCourses.map((c, i) => (
          <View key={i} style={st.course} wrap={false}>
            {c.name ? <Text style={st.courseName}>{stripUnsupported(c.name)}</Text> : null}
            {c.dishes.map((d, j) => (
              <Text key={j} style={st.dish}>
                {stripUnsupported(d)}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </Page>
  );
}
