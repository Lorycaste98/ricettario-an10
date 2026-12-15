// Caratteri del PDF «Per gli ospiti» (public/fonts/ospiti/), 14/12/2026.
// Scarica da Google Fonts i TTF ridotti ai caratteri latini (ASCII, Latin-1, Latin Extended-A,
// punteggiatura tipografica) con il parametro `text`: niente greco/cirillico, file piccoli.
// La lista è `GUEST_CHARSET` di lib/guest-charset.ts, la stessa che i form e le API controllano
// al salvataggio: se la allarghi, rigenera i file con questo script.
// Uso: node docs/design/fonts/build-guest-pdf-fonts.mjs (Node ≥ 23.6, legge il .ts da solo)
import { mkdir, writeFile } from "node:fs/promises";
import { GUEST_CHARSET as TEXT } from "../../../lib/guest-charset.ts";

const FONTS = [
  ["eb-garamond-400.ttf", "EB+Garamond:ital,wght@0,400"],
  ["eb-garamond-400-italic.ttf", "EB+Garamond:ital,wght@1,400"],
  ["eb-garamond-700.ttf", "EB+Garamond:ital,wght@0,700"],
  ["courier-prime-700.ttf", "Courier+Prime:wght@700"],
  ["inter-700.ttf", "Inter:wght@700"],
];

const out = new URL("../../../public/fonts/ospiti/", import.meta.url);
await mkdir(out, { recursive: true });
for (const [file, family] of FONTS) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(TEXT)}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error(`Nessun TTF per ${family}:\n${css}`);
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  await writeFile(new URL(file, out), buf);
  console.log(file, buf.length);
}
