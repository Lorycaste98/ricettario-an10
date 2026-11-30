import Link from "next/link";
import type { ComponentType } from "react";
import { BookOpen, Check, Copy, EyeOff, Plus } from "lucide-react";
import type { AdminOverview } from "@/lib/admin-overview";
import type { HubData, HubTodo } from "@/lib/admin-hub";
import type { NextMenu } from "@/lib/queries";
import { PageHeader } from "@/components/ds/PageHeader";
import { AdminTag } from "@/components/ds/Tag";
import { buttonClasses } from "@/components/ds/button-classes";
import { ClocheIcon, GroceryBagIcon, PotIcon } from "@/components/icons";
import { NextMenuCard } from "@/components/menu/NextMenuCard";
import { AdminMore } from "@/components/admin/AdminMore";
import { HubCaption } from "@/components/admin/HubCaption";
import { HubNews } from "@/components/admin/HubNews";
import { HubRow, hubListCls } from "@/components/admin/HubRow";
import type { AdminArea } from "@/components/admin/admin-sections";

/**
 * Hub «dietro le quinte» (`/admin`, quinta voce col cappello; D7, D9), rifatto il 30/11/2026 sul
 * mockup `docs/design/schermate/7-hub-admin-v2.html`. **Stesse zone su ogni schermo**, cambia solo il
 * numero di colonne (1 · 2 da 620px di contenitore · 3 da 1000px):
 * - testata: «Nuova ricetta» (l'unica azione arancio), «Nuovo menù», menù «Altro» 13.10;
 * - prossimo servizio 13.9 (`NextMenuCard tone="backstage"`, indaco come la navigazione);
 * - Da fare (solo ciò che va sistemato), Ultimi voti (solo recensioni, ogni riga porta al suo ospite),
 *   Archivio (con l'ultima cottura).
 * Statistiche, categorie e tag, import, utenti, aspetto del sito, profilo, impostazioni ed Esci
 * stanno in «Altro». Solo presentazione: i dati li legge `app/admin/page.tsx`.
 */
const TODO_META: Record<HubTodo["key"], { title: string; icon: ComponentType<{ className?: string }>; area: AdminArea }> = {
  "menu-non-pronti": { title: "Menù in programma non pronti", icon: ClocheIcon, area: "menu" },
  "foglio-ospiti": { title: "Menù senza foglio per gli ospiti", icon: ClocheIcon, area: "menu" },
  ricette: { title: "Ricette non pronte", icon: EyeOff, area: "ricette" },
  ingredienti: { title: "Ingredienti forse doppi", icon: Copy, area: "ingredienti" },
};

function CreateButtons() {
  return (
    <>
      <Link href="/admin/ricette/nuova" className={buttonClasses("primary", "md", "min-w-0")}>
        <Plus aria-hidden /> Nuova ricetta
      </Link>
      <Link href="/admin/menu/nuovo" className={buttonClasses("secondary", "md", "min-w-0")}>
        <Plus aria-hidden /> Nuovo menù
      </Link>
    </>
  );
}

export function AdminDashboard({
  username,
  today,
  isSuperAdmin,
  overview,
  next,
  share,
  hub,
}: {
  username: string;
  today: string;
  isSuperAdmin: boolean;
  overview: AdminOverview;
  next: NextMenu | null;
  share: { url: string; qrDataUrl: string } | null;
  hub: HubData;
}) {
  const todo = (
    <section aria-labelledby="hub-todo" className="flex min-w-0 flex-col">
      <HubCaption id="hub-todo">Da fare</HubCaption>
      {hub.todos.length === 0 ? (
        <div className="flex items-center gap-3 rounded-card border border-blu-150 bg-white px-3.5 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.65rem] bg-verde-50 text-verde">
            <Check className="size-[1.1rem]" aria-hidden />
          </span>
          <p>
            <b className="block">Tutto in ordine</b>
            <span className="text-(length:--fs-meta) text-grigio">Niente ricette da finire né menù da sistemare.</span>
          </p>
        </div>
      ) : (
        <div className={hubListCls}>
          {hub.todos.map((t) => (
            <HubRow key={t.key} href={t.href} icon={TODO_META[t.key].icon} area={TODO_META[t.key].area} title={TODO_META[t.key].title} hint={t.hint} count={t.count} />
          ))}
        </div>
      )}
    </section>
  );

  const archive = (
    <section aria-labelledby="hub-archive" className="flex min-w-0 flex-col">
      <HubCaption id="hub-archive">Archivio</HubCaption>
      <div className={hubListCls}>
        <HubRow
          href="/admin/ricette"
          icon={BookOpen}
          area="ricette"
          title="Ricette"
          hint={overview.recipesHidden ? `${overview.recipesHidden} non pronte · ${overview.cooks30d} cotture in 30 giorni` : `tutte pronte · ${overview.cooks30d} cotture in 30 giorni`}
          value={String(overview.recipes)}
        />
        <HubRow
          href="/admin/menu"
          icon={ClocheIcon}
          area="menu"
          title="Menù"
          hint={overview.menusUpcoming ? `${overview.menusUpcoming} in programma` : "nessuno in programma"}
          value={String(overview.menus)}
        />
        <HubRow
          href="/admin/ingredienti"
          icon={GroceryBagIcon}
          area="ingredienti"
          title="Ingredienti"
          hint={`${overview.ingredientsExcluded} fuori dalle statistiche`}
          value={String(overview.ingredients)}
        />
        {/* le cotture non stanno più fra i voti: l'ultima qui, il resto in Statistiche */}
        {hub.lastCook && (
          <HubRow
            href={`/ricette/${hub.lastCook.recipeId}`}
            icon={PotIcon}
            area="ricette"
            title={`Ultima cottura: ${hub.lastCook.recipe}`}
            hint={`${new Date(hub.lastCook.at).toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "Europe/Rome" })} · ${
              hub.lastCook.total === 1 ? "la prima volta" : `${hub.lastCook.total} volte in tutto`
            }`}
          />
        )}
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-(--gap)">
      <PageHeader
        title={
          <>
            Gestione
            <AdminTag />
          </>
        }
        meta={`Ciao ${username} · ${today}`}
        actions={
          <>
            <span className="hidden gap-2 @min-[620px]:flex">
              <CreateButtons />
            </span>
            <AdminMore overview={overview} isSuperAdmin={isSuperAdmin} username={username} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-2 @min-[620px]:hidden">
        <CreateButtons />
      </div>

      {next ? (
        <NextMenuCard menu={next} tone="backstage" share={share} after={hub.after} />
      ) : (
        <section className="flex flex-col gap-3 rounded-card border border-dashed border-blu-250 bg-white px-[1.1em] py-[1em] @min-[620px]:flex-row @min-[620px]:items-center @min-[620px]:px-[1.5em]">
          <div className="min-w-0 flex-1">
            <p className="text-[0.75rem] font-bold tracking-[0.12em] text-grigio uppercase">Prossimo servizio</p>
            <h2 className="text-(length:--fs-sec) font-bold">Nessun menù in programma</h2>
            <p className="text-(length:--fs-meta) text-grigio">Dai una data a un menù e qui vedrai conto alla rovescia, spesa e modalità cucina.</p>
          </div>
          <Link href="/admin/menu" className={buttonClasses("secondary")}>
            <ClocheIcon aria-hidden /> Scegli un menù
          </Link>
        </section>
      )}

      {/* 1 colonna · 2 (Da fare + Archivio | Novità) · 3 */}
      <div className="grid items-start gap-(--gap) @min-[620px]:grid-cols-2 @min-[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-(--gap)">
          {todo}
          {/* su due colonne l'archivio sta sotto «Da fare»; su una e su tre ha il suo posto */}
          <div className="hidden flex-col @min-[620px]:@max-[999px]:flex">{archive}</div>
        </div>
        <HubNews items={hub.news} reviewDates={hub.reviewDates} />
        <div className="flex min-w-0 flex-col @min-[620px]:@max-[999px]:hidden">{archive}</div>
      </div>
    </div>
  );
}
