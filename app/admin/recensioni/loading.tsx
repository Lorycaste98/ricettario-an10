import { Skeleton } from "@/components/ds/Progress";
import { PageLoader } from "@/components/brand/An10Loader";

/**
 * Caricamento delle Recensioni (12.7, 12.8): stessa forma di `ReviewsBrowser` — testata, ricerca +
 * «Filtri», gruppi apribili larghi al massimo `max-w-3xl` (biglietto della data, nome, riepilogo,
 * media a destra), il primo aperto con qualche voto. Prima usava la tabella generica di Gestione.
 */
export default function Loading() {
  return (
    <>
      <PageLoader />
      <div className="flex flex-col gap-4" aria-busy>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="flex max-w-3xl flex-col gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-(--h-field) flex-1 rounded-[0.625rem]" />
            <Skeleton className="h-(--h-btn) w-28" />
          </div>
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-card border border-blu-150 bg-white">
                <div className="flex min-h-15 items-center gap-3 py-2.5 pr-3.5 pl-2.5">
                  <Skeleton className="size-4 shrink-0" />
                  <Skeleton className="h-14 w-12 shrink-0" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4.5 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-6 w-14 shrink-0 rounded-full" />
                </div>
                {i === 0 && (
                  <div className="flex flex-col border-t border-blu-150 bg-adm-50 pl-9">
                    {Array.from({ length: 3 }).map((_, j) => (
                      <div key={j} className="flex items-center gap-3 border-b border-adm-150 py-2.5 pr-3.5 last:border-0">
                        <Skeleton className="size-8 shrink-0 rounded-full" />
                        <Skeleton className="h-4 flex-1" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
