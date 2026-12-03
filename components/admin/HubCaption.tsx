import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/**
 * Titolo di zona dell'hub `/admin` (2.3: maiuscolo spaziato), alto 44px per tutte le colonne così
 * le schede partono alla stessa altezza; a destra un link facoltativo («Tutte ›»).
 */
export function HubCaption({
  id,
  children,
  extra,
  link,
}: {
  id: string;
  children: string;
  extra?: ReactNode;
  link?: { href: string; label: string };
}) {
  return (
    <div className="mb-1 flex min-h-11 items-center gap-2">
      <h2 id={id} className="text-[0.75rem] font-bold tracking-[0.08em] text-grigio uppercase">
        {children}
      </h2>
      {extra}
      {link && (
        <Link
          href={link.href}
          className="ml-auto inline-flex min-h-11 items-center gap-0.5 text-[0.875rem] font-semibold text-blu-700 hover:underline"
        >
          {link.label} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
