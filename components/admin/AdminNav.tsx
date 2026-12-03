"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { backLinkCls } from "@/components/ui/back-link-classes";
import type { AdminOverview } from "@/lib/admin-overview";
import { ADMIN_FORM_ROUTE } from "@/components/admin/admin-sections";
import { AdminMore } from "@/components/admin/AdminMore";

/**
 * Cornice dell'area Gestione (restyle fase 5, DESIGN.md D7; rifatta il 30/11/2026 col nuovo hub).
 * Usata da `app/admin/layout.tsx` e, per l'admin, da `app/impostazioni/layout.tsx` (blocco «Tu», D9).
 * - Hub `/admin` e form (nuova/modifica ricetta e menù): niente cornice, hanno la loro testata.
 * - Sotto-pagine, a ogni larghezza: in cima «‹ Gestione» (torna all'hub) e «Sezioni», lo stesso
 *   pannello «Altro» dell'hub con in più Crea e Archivio (`AdminMore mode="pages"`). Niente più
 *   colonna a sinistra: l'organizzazione è una sola, quella dell'hub.
 */
export function AdminFrame({
  overview,
  isSuperAdmin,
  username,
  children,
}: {
  overview: AdminOverview;
  isSuperAdmin: boolean;
  username: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (ADMIN_FORM_ROUTE.test(pathname) || pathname === "/admin") return <>{children}</>;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Link href="/admin" className={clsx(backLinkCls, "min-w-0")}>
          <ChevronLeft size={18} className="shrink-0" aria-hidden />
          <span className="truncate">Gestione</span>
        </Link>
        <AdminMore overview={overview} isSuperAdmin={isSuperAdmin} username={username} mode="pages" />
      </div>
      {children}
    </div>
  );
}
