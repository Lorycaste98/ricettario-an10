"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BarChart3, ChefHat, LayoutDashboard, LayoutGrid, LogOut, Plus, Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ds/button-classes";
import { useLogout } from "@/components/shell/AppNav";
import { HubRow, hubListCls } from "@/components/admin/HubRow";
import { ADMIN_SECTIONS, ADMIN_YOU } from "@/components/admin/admin-sections";
import type { AdminOverview } from "@/lib/admin-overview";

/**
 * 13.10 · menù «Altro» di Gestione, foglio dal basso sotto i 700px di schermo e pannello a destra
 * da lì in su (`Modal variant="drawer"`). Due usi, stesso pannello:
 * - `mode="hub"` (hub `/admin`): solo le sezioni che nell'hub non ci sono — Contenuti (Categorie
 *   e tag, Statistiche, Importa) · Persone e sito (Utenti solo superadmin, Aspetto) · Tu (chi sei,
 *   Profilo, Impostazioni, Esci);
 * - `mode="pages"` (sotto-pagine, in alto a destra accanto a «‹ Gestione»): in più «Torna a
 *   Gestione», Crea e l'Archivio con Recensioni, così da ogni pagina si va ovunque; la pagina in
 *   cui sei è segnata «qui». Sostituisce la vecchia colonna di navigazione a sinistra.
 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4 last:mb-0">
      <h3 className="mb-1.5 text-[0.75rem] font-bold tracking-[0.08em] text-grigio uppercase">{title}</h3>
      <div className={hubListCls}>{children}</div>
    </section>
  );
}

export function AdminMore({
  overview,
  isSuperAdmin,
  username,
  mode = "hub",
}: {
  overview: AdminOverview;
  isSuperAdmin: boolean;
  username: string;
  mode?: "hub" | "pages";
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const logout = useLogout();
  const close = () => setOpen(false);
  const pages = mode === "pages";
  const sec = (key: string) => ADMIN_SECTIONS.find((s) => s.key === key)!;
  const here = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const row = (href: string, rest: Omit<Parameters<typeof HubRow>[0], "href" | "onClick" | "current">) => (
    <HubRow key={href} href={href} onClick={close} current={pages && here(href)} {...rest} />
  );
  const voc = sec("vocabolario");
  const stats = sec("statistiche");
  const users = sec("utenti");
  const look = sec("aspetto");
  const rev = sec("recensioni");

  return (
    <>
      {pages ? (
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={buttonClasses("tonal", "sm", "bg-adm-100! text-adm-900! hover:bg-adm-150!")}>
          <LayoutGrid aria-hidden /> Sezioni
        </button>
      ) : (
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
      )}

      <Modal
        open={open}
        onClose={close}
        title={pages ? "Gestione" : "Altro"}
        variant="drawer"
        bodyClassName="bg-adm-50 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]!"
      >
        {pages && (
          <>
            <div className={`${hubListCls} mb-4`}>
              <HubRow href="/admin" onClick={close} icon={LayoutDashboard} area="neutro" title="Torna a Gestione" hint="prossimo servizio, da fare, novità" />
            </div>
            <Group title="Crea">
              <HubRow href="/admin/ricette/nuova" onClick={close} icon={Plus} area="ricette" title="Nuova ricetta" />
              <HubRow href="/admin/menu/nuovo" onClick={close} icon={Plus} area="menu" title="Nuovo menù" />
            </Group>
            <Group title="Archivio">
              {(["ricette", "menu", "ingredienti"] as const).map((k) => {
                const s = sec(k);
                return row(s.href, { icon: s.icon, area: s.area, title: s.label, value: String(k === "ricette" ? overview.recipes : k === "menu" ? overview.menus : overview.ingredients) });
              })}
              {row(rev.href, { icon: rev.icon, area: rev.area, title: rev.label, value: String(overview.reviews) })}
            </Group>
          </>
        )}
        <Group title="Contenuti">
          {row(voc.href, { icon: voc.icon, area: voc.area, title: voc.label, hint: `${overview.categories} categorie · ${overview.tags} tag` })}
          {row(stats.href, { icon: BarChart3, area: "neutro", title: stats.label, hint: "cotture, ingredienti, categorie, tag" })}
          {row("/admin/import", { icon: Upload, area: "neutro", title: "Importa ricette", hint: "da un file JSON" })}
        </Group>
        <Group title="Persone e sito">
          {isSuperAdmin && row(users.href, { icon: users.icon, area: "neutro", title: users.label, hint: `${overview.users} account · ${overview.superadmins} superadmin` })}
          {row(look.href, { icon: look.icon, area: "neutro", title: look.label, hint: "cosa mostrano le card a tutti" })}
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
          {ADMIN_YOU.map((y) => row(y.href, { icon: y.icon, area: "neutro", title: y.label, hint: y.hint }))}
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
