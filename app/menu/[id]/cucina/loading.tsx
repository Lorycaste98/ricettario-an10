import { Skeleton } from "@/components/ds/Progress";
import { backLinkCls } from "@/components/ui/back-link-classes";
import { PageLoader } from "@/components/brand/An10Loader";

/**
 * Caricamento della modalità cucina (strada C): loader AN10 (10.6) sopra uno skeleton con la forma
 * della pagina vera — testata 9.5 con la scelta «Programma | Cucina» a destra (sotto i 600px a tutta
 * larghezza sotto la testata), la fila dei blocchi 13.12, poi una scheda con corsie. La vista (Programma o Cucina) la
 * sceglie il browser, quindi lo skeleton resta generico: righe con nome sopra e barra sotto.
 */
export default function CucinaLoading() {
  return (
    <>
      <PageLoader />
      <div className="flex flex-col gap-4" aria-busy>
        <span className={`${backLinkCls} w-36`} aria-hidden />
        {/* testata: miniatura · titolo · meta, scelta delle viste a destra */}
        <div className="flex items-center gap-3">
          <Skeleton className="size-14 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-7 w-1/2" />
            <Skeleton className="h-3.5 w-1/3" />
          </div>
          <Skeleton className="h-(--h-btn) w-44 shrink-0 rounded-ctl @max-[599px]:hidden" />
        </div>
        {/* sotto i 600px la scelta delle viste va a tutta larghezza sotto la testata */}
        <Skeleton className="h-(--h-btn) w-full rounded-ctl @min-[600px]:hidden" />
        {/* fila 13.12: tre blocchi separati da filetti (servizio, mancano, si inizia) */}
        <div className="flex">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-1 flex-col gap-1.5 border-l border-blu-200 px-2.5 first:border-l-0 first:pl-0 @min-[600px]:px-6">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-6 w-3/5" />
            </div>
          ))}
        </div>
        {/* scheda con le corsie */}
        <div className="overflow-hidden rounded-card border border-blu-150 bg-white">
          <div className="flex items-center gap-3 border-b border-blu-150 px-(--pad) py-2.5">
            <Skeleton className="h-6 w-32" />
            <span className="flex-1" />
            <Skeleton className="h-8 w-28 rounded-ctl" />
          </div>
          <Skeleton className="h-12 rounded-none" />
          {[38, 22, 55, 14, 30].map((w, i) => (
            <div key={i} className="flex flex-col gap-1.5 border-b border-blu-100 px-3 py-2 last:border-0" style={{ paddingLeft: `${10 + i * 12}%` }}>
              <Skeleton className="h-3.5 w-40 max-w-full" />
              <span style={{ width: `${w}%` }}>
                <Skeleton className="h-[18px] rounded-md" />
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
