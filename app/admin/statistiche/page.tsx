import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import { getStats } from "@/lib/admin-stats";
import { StatsBoard } from "@/components/admin/StatsBoard";

export const metadata: Metadata = { title: "Statistiche — Ricettario" };

/** Statistiche (13.3): periodo «Tutto» dal server, gli altri periodi da `/api/admin/stats`. */
export default async function StatistichePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const initial = await getStats(null);
  return (
    <StatsBoard initial={initial} />
  );
}
