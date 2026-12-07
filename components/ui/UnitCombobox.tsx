"use client";

import { SuggestCombobox } from "@/components/ui/SuggestCombobox";
import { displayUnit } from "@/lib/units";

/**
 * Elemento 11.6 · cerca e crea (unità di misura) nella riga ingrediente del form ricetta.
 * Voci = unità già usate dalle ricette (`GET /api/units`, dalla più usata). Scrivendo «gr» la
 * tendina propone «g» (`displayUnit`) e uscendo dal campo il testo diventa «g»; un'unità mai
 * usata si aggiunge con «Crea «…»» (nessun catalogo a DB: esiste da quando una ricetta la usa).
 */
interface Props {
  value: string;
  onChange: (v: string) => void;
  units: string[];
  onNewUnit: (unit: string) => void;
  className?: string;
}

export function UnitCombobox({ value, onChange, units, onNewUnit, className = "" }: Props) {
  return (
    <SuggestCombobox
      value={value}
      onChange={onChange}
      options={units}
      onCreate={onNewUnit}
      normalize={(v) => displayUnit(v) ?? ""}
      placeholder="g"
      ariaLabel="Unità"
      className={className}
      wrapperClassName="relative w-[3.25rem] shrink-0"
    />
  );
}
