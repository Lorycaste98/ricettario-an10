import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { MessageSquareHeart } from "lucide-react";
import { PageHeader } from "@/components/ds/PageHeader";
import { EmptyState } from "@/components/ds/Feedback";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { ReviewsBrowser } from "@/components/admin/ReviewsBrowser";
import type { AdminReview } from "@/components/admin/ReviewMiniCard";

export const metadata: Metadata = { title: "Recensioni — Ricettario" };

/**
 * Dall'hub («Ultimi voti») si arriva con `?menu=<id|senza>&ospite=<nome>` (gruppo e ospite aperti)
 * o con `?nuove=1` (aperti i gruppi con voti nuovi).
 */
export default async function RecensioniPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const focus = { menu: one(sp.menu), guest: one(sp.ospite), fresh: one(sp.nuove) === "1" };
  const session = await getSession();
  if (!session) redirect("/login");

  // Una sola query sulla tabella Review: ogni recensione porta con sé ricetta e
  // menù d'origine (null = nota personale admin). Filtri e raggruppamenti sono
  // calcolati client-side dalla lista piatta.
  const raw = await db.review.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nickname: true,
      rating: true,
      comment: true,
      createdAt: true,
      recipe: { select: { id: true, name: true, quick: true, photo: true } },
      menu: { select: { id: true, name: true, date: true } },
    },
  });

  const reviews: AdminReview[] = raw.map((r) => ({
    id: r.id,
    nickname: r.nickname,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    recipe: r.recipe,
    menu: r.menu && { ...r.menu, date: r.menu.date?.toISOString() ?? null },
  }));

  const totalReviews = reviews.length;
  const globalAvg = totalReviews ? (reviews.reduce((s, r) => s + r.rating, 0) / totalReviews).toFixed(1).replace(".", ",") : null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Recensioni"
        meta={`${totalReviews} recension${totalReviews === 1 ? "e" : "i"} degli ospiti${globalAvg ? ` · media ${globalAvg}` : ""}`}
      />
      {totalReviews === 0 ? (
        <EmptyState icon={<MessageSquareHeart />} title="Ancora nessuna recensione">
          Gli ospiti votano dal link «Recensioni ospiti» nella pagina del menù.
        </EmptyState>
      ) : (
        <ReviewsBrowser reviews={reviews} focus={focus} />
      )}
    </div>
  );
}
