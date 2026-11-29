import { Skeleton } from "@/components/ds/Progress";
import { PageLoader } from "@/components/brand/An10Loader";

/** Caricamento dell'hub di Gestione: testata, scheda del prossimo servizio, tre zone */
export default function Loading() {
  return (
    <>
      <PageLoader />
      <div className="flex flex-col gap-(--gap)" aria-busy>
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-3.5 w-56" />
          </div>
          <Skeleton className="h-(--h-btn) w-24 rounded-ctl" />
        </div>
        <div className="grid grid-cols-2 gap-2 @min-[620px]:hidden">
          <Skeleton className="h-(--h-btn) rounded-ctl" />
          <Skeleton className="h-(--h-btn) rounded-ctl" />
        </div>
        <Skeleton className="h-56 rounded-card bg-adm-150" />
        <div className="grid items-start gap-(--gap) @min-[620px]:grid-cols-2 @min-[1000px]:grid-cols-3">
          {["h-40", "h-56", "h-40"].map((h, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className={`${h} rounded-card`} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
