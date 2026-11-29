"use client";

import { useState, type ReactNode } from "react";
import { BarChart3, ChefHat, LayoutGrid, LogOut, Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ds/button-classes";
import { useLogout } from "@/components/shell/AppNav";
import { HubRow, hubListCls } from "@/components/admin/HubRow";
import { ADMIN_SECTIONS, ADMIN_YOU } from "@/components/admin/admin-sections";
import type { AdminOverview } from "@/lib/admin-overview";

/**
 * 13.10 · menù «Altro» dell'hub `/admin`: le sezioni che si usano di rado, fuori dalla pagina.
 * Foglio dal basso sotto i 700px di schermo, pannello a destra da lì in su (`Modal variant="drawer"`).
 * Contenuti (Categorie e tag, Statistiche, Importa) · Persone e sito (Utenti solo superadmin,
 * Aspetto del sito) · Tu (chi sei, Profilo, Impostazioni, Esci).
 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4 last:mb-0">
      <h3 className="mb-1.5 text-[0.75rem] font-bold tracking-[0.08em] text-grigio uppercase">{title}</h3>
      <div className={hubListCls}>{children}</div>
    </section>
  );
}

export function AdminMore({ overview, isSuperAdmin, username }: { overview: AdminOverview; isSuperAdmin: boolean; username: string }) {
  const [open, setOpen] = useState(false);
  const logout = useLogout();
  const close = () => setOpen(false);
  const sec = (key: string) => ADMIN_SECTIONS.find((s) => s.key === key)!;
  const voc = sec("vocabolario");
  const stats = sec("statistiche");
  const users = sec("utenti");
  const look = sec("aspetto");

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={buttonClasses("tonal", "md", "bg-adm-100! text-adm-900! hover:bg-adm-150!")}
      >
        <LayoutGrid aria-hidden />
        <span className="flex flex-col items-start leading-tight">
          Altro
          <span className="hidden text-[0.6875rem] font-medium text-grigio @min-[620px]:block">categorie, utenti, profilo</span>
        </span>
      </button>

      <Modal open={open} onClose={close} title="Altro" variant="drawer" bodyClassName="bg-adm-50 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]!">
        <Group title="Contenuti">
          <HubRow href={voc.href} icon={voc.icon} area={voc.area} title={voc.label} hint={`${overview.categories} categorie · ${overview.tags} tag`} onClick={close} />
          <HubRow href={stats.href} icon={BarChart3} area="neutro" title={stats.label} hint="cotture, ingredienti, categorie, tag" onClick={close} />
          <HubRow href="/admin/import" icon={Upload} area="neutro" title="Importa ricette" hint="da un file JSON" onClick={close} />
        </Group>
        <Group title="Persone e sito">
          {isSuperAdmin && (
            <HubRow href={users.href} icon={users.icon} area="neutro" title={users.label} hint={`${overview.users} account · ${overview.superadmins} superadmin`} onClick={close} />
          )}
          <HubRow href={look.href} icon={look.icon} area="neutro" title={look.label} hint="cosa mostrano le card a tutti" onClick={close} />
        </Group>
        <Group title="Tu">
          <div className="flex items-center gap-3 px-3.5 py-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-adm-900 text-white">
              <ChefHat className="size-5" aria-hidden />
            </span>
            <p className="min-w-0">
              <span className="block text-(length:--fs-meta) text-grigio">Sei entrato come</span>
              <span className="block truncate font-bold">{username}</span>
            </p>
          </div>
          {ADMIN_YOU.map((y) => (
            <HubRow key={y.href} href={y.href} icon={y.icon} area="neutro" title={y.label} hint={y.hint} onClick={close} />
          ))}
          <button
            type="button"
            onClick={logout}
            className="flex min-h-13 w-full items-center gap-3 rounded-b-card px-3.5 py-2.5 text-left font-semibold text-blu-700 transition-colors hover:bg-blu-50"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.65rem] bg-adm-100">
              <LogOut className="size-[1.1rem]" aria-hidden />
            </span>
            Esci
          </button>
        </Group>
      </Modal>
    </>
  );
}
