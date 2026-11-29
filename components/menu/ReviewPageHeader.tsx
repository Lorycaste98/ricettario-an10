"use client";

import { An10LogoAnimated } from "@/components/brand/An10LogoAnimated";
import { An10Logo } from "@/components/brand/An10Logo";

/**
 * Testata della pagina pubblica `/recensisci/[token]` (mockup `docs/design/schermate/8-vota-v2.html`):
 * fascia `blu-800` sotto la barra di stato, **logo AN10 che si disegna** quando l'ospite arriva (uno
 * dei «momenti speciali» del logo animato), nome del menù e una riga «Vota i piatti che hai
 * assaggiato · giorno». Senza `name` resta solo il logo (link non valido: niente inviti a votare).
 * `skeleton` = stessa fascia ferma per il `loading.tsx`.
 */
export function ReviewPageHeader({ name, date, skeleton = false }: { name?: string; date?: string | null; skeleton?: boolean }) {
  const day = date ? new Date(date).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : null;
  return (
    <header
      className="bg-blu-800 px-4 pb-5 text-center text-white"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 1.25rem)" }}
    >
      <div className="mx-auto flex max-w-xl flex-col items-center gap-1.5">
        {skeleton || !name ? (
          <An10Logo variant="orizzontale" title="Ricettario AN10" className="h-7 w-auto" />
        ) : (
          <An10LogoAnimated title="Ricettario AN10" className="h-7 w-auto" />
        )}
        {skeleton ? (
          <span className="mt-2 h-7 w-48 rounded-ctl bg-blu-700" />
        ) : (
          name && <h1 className="mt-2 text-[1.5rem] leading-tight font-bold text-balance">{name}</h1>
        )}
        {name && !skeleton && (
          <p className="text-[0.875rem] text-blu-200">
            Vota i piatti che hai assaggiato{day && ` · ${day}`}
          </p>
        )}
      </div>
    </header>
  );
}
