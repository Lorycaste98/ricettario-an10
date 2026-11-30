import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { clsx } from "clsx";
import { ChevronRight } from "lucide-react";
import { AREA_CLS, type AdminArea } from "@/components/admin/admin-sections";

/**
 * Riga dell'hub `/admin` e del pannello «Altro»: icona sul quadratino col colore di area (13.2),
 * titolo, riga sotto (fino a due righe: è l'informazione, non va tagliata), numero facoltativo
 * (`count` = pastiglia di «Da fare», `value` = numero dell'archivio) e freccia. Va dentro una
 * scheda `divide-y`.
 */
export function HubRow({
  href,
  icon: Icon,
  area,
  title,
  hint,
  count,
  value,
  onClick,
  current,
}: {
  href: string;
  icon: ComponentType<{ className?: string }>;
  area: AdminArea;
  title: string;
  hint?: ReactNode;
  count?: number;
  value?: string;
  onClick?: () => void;
  /** pagina in cui sei (menù delle sezioni nelle sotto-pagine): «qui» al posto della freccia */
  current?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={current ? "page" : undefined}
      className={clsx(
        "flex min-h-13 items-center gap-3 px-3.5 py-2.5 transition-colors first:rounded-t-card last:rounded-b-card",
        current ? "bg-adm-100" : "hover:bg-blu-50"
      )}
    >
      <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-[0.65rem]", AREA_CLS[area].bg, AREA_CLS[area].text)}>
        <Icon className="size-[1.1rem]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block leading-tight font-semibold text-pretty">{title}</span>
        {hint && <span className="mt-0.5 line-clamp-2 block text-(length:--fs-meta) leading-snug text-grigio">{hint}</span>}
      </span>
      {count !== undefined && (
        <span className="tabular inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded-full bg-adm-100 px-2 text-[0.8125rem] font-bold text-adm-900">
          {count}
        </span>
      )}
      {value !== undefined && <span className="tabular shrink-0 font-bold text-blu-800">{value}</span>}
      {current ? (
        <span className="shrink-0 text-[0.75rem] font-bold text-adm-900">qui</span>
      ) : (
        <ChevronRight className="size-4 shrink-0 text-grigio-chiaro" aria-hidden />
      )}
    </Link>
  );
}

/** Scheda bianca che contiene le righe */
export const hubListCls = "flex flex-col divide-y divide-blu-150 rounded-card border border-blu-150 bg-white";
