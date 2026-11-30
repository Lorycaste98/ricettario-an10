import { Skeleton } from "@/components/ds/Progress";
import { PageLoader } from "@/components/brand/An10Loader";

/** Caricamento delle Statistiche: testata, periodo, numeri e classifiche (stessa disposizione) */
export default function Loading() {
  return (
    <>
      <PageLoader />
      <div className="@container flex flex-col gap-4" aria-busy>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        <Skeleton className="h-(--h-field) w-full rounded-ctl @min-[620px]:max-w-md" />
        <div className="grid grid-cols-2 gap-2 @min-[760px]:grid-cols-3">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="col-span-2 h-24 rounded-card @min-[760px]:col-span-1" />
        </div>
        <div className="grid gap-4 @min-[760px]:grid-cols-2">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
      </div>
    </>
  );
}
