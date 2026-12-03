import { Skeleton } from "@/components/ds/Progress";
import { ReviewPageHeader } from "@/components/menu/ReviewPageHeader";

/** Fuori dalla cornice come la pagina: stessa testata ferma e schede compatte */
export default function RecensisciLoading() {
  return (
    <div className="ds min-h-dvh bg-sfondo" aria-busy>
      <ReviewPageHeader skeleton />
      <div className="mx-auto flex w-full max-w-xl flex-col gap-2.5 px-4 pt-4">
        <Skeleton className="h-[4.5rem] rounded-card" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[7.5rem] rounded-card" />
        ))}
      </div>
    </div>
  );
}
