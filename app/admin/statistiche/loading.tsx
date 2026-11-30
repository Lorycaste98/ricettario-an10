import { Skeleton } from "@/components/ds/Progress";
import { PageLoader } from "@/components/brand/An10Loader";

/** Caricamento delle Statistiche: testata, periodo e numeri, caselle (stessa disposizione di StatsBoard) */
export default function Loading() {
  return (
    <>
      <PageLoader />
      <div className="flex flex-col gap-3" aria-busy>
        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-3.5 w-28" />
          </div>
          <Skeleton className="h-(--h-sm) w-32 rounded-ctl" />
        </div>
        <div className="flex flex-col gap-2 @min-[1000px]:flex-row">
          <Skeleton className="h-(--h-field) w-full rounded-ctl @min-[1000px]:w-[26rem]" />
          <Skeleton className="h-12 flex-1 rounded-card" />
        </div>
        <div className="grid gap-3 @min-[620px]:grid-cols-2 @min-[1000px]:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className={`h-60 rounded-card ${i ? "hidden @min-[620px]:block" : ""}`} />
          ))}
        </div>
      </div>
    </>
  );
}
