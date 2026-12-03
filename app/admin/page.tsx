import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import { getAdminOverview } from "@/lib/admin-overview";
import { getHubData } from "@/lib/admin-hub";
import { getNextMenu } from "@/lib/queries";
import { reviewShare } from "@/lib/review-share";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata: Metadata = { title: "Gestione — Ricettario" };

/** Data di oggi in italiano, nel fuso del ricettario (il server Vercel è in UTC) */
function todayLabel() {
  return new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" }).format(new Date());
}

/** Hub «dietro le quinte»: prossimo servizio, da fare, novità, archivio (vedi `AdminDashboard`) */
export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [overview, next] = await Promise.all([getAdminOverview(), getNextMenu(true)]);
  const [hub, share] = await Promise.all([getHubData(next?.id ?? null), reviewShare(next?.reviewToken)]);

  return (
    <AdminDashboard
      username={session.username}
      today={todayLabel()}
      isSuperAdmin={session.role === "SUPERADMIN"}
      overview={overview}
      next={next}
      share={share}
      hub={hub}
    />
  );
}
