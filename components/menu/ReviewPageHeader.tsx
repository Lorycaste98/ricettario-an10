"use client";

import { An10LogoAnimated } from "@/components/brand/An10LogoAnimated";
import { An10Logo } from "@/components/brand/An10Logo";

/**
 * Testata della pagina pubblica `/recensisci/[token]`: fascia `blu-800` sotto la barra di stato,
 * **logo AN10 che si disegna** quando l'ospite arriva (uno dei «momenti speciali» del logo animato),
 * nome del menù e una riga di istruzioni. `skeleton` = stessa fascia ferma per il `loading.tsx`.
 */
export function ReviewPageHeader({ name, skeleton = false }: { name?: string; skeleton?: boolean }) {
  return (
    <header
      className="bg-blu-800 px-4 pb-5 text-center text-white"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 1.25rem)" }}
    >
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2">
        {skeleton ? (
          <An10Logo variant="orizzontale" title="Ricettario AN10" className="h-7 w-auto" />
        ) : (
          <An10LogoAnimated title="Ricettario AN10" className="h-7 w-auto" />
        )}
        <p className="mt-2 text-[0.6875rem] font-bold tracking-[0.2em] text-blu-200 uppercase">Vota il menù</p>
        {skeleton ? (
          <span className="h-7 w-48 rounded-ctl bg-blu-700" />
        ) : (
          <h1 className="text-[1.5rem] leading-tight font-bold text-balance">{name}</h1>
        )}
        <p className="max-w-[34ch] text-[0.875rem] text-blu-200">Dai un voto da 1 a 10 ai piatti che hai assaggiato. Non serve registrarsi.</p>
      </div>
    </header>
  );
}
