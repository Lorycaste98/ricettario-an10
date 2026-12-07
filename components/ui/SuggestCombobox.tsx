"use client";

import { useState, useEffect, useRef } from "react";
import { clsx } from "clsx";
import { Plus } from "lucide-react";
import { dropdownCls, dropdownItemCls, dropdownNewCls } from "@/components/admin/FormParts";

/**
 * Elemento 11.6 · **cerca e crea** su un campo di testo: tendina con le voci già esistenti che
 * contengono quello che scrivi e, se nessuna è uguale, «Crea «…»» in fondo. Base comune di
 * `IngredientCombobox` (nome, catalogo `IngredientMaster`) e `UnitCombobox` (unità).
 *
 * `normalize` porta il testo nella forma delle voci prima di confrontarlo (unità: «gr» → «g»);
 * senza, il confronto è solo a meno delle maiuscole. Uscendo dal campo, un testo uguale a una voce
 * esistente prende la sua grafia («zucchero» → «Zucchero», «GR» → «g»): così non nascono doppioni.
 */
interface Props {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  /** Voce nuova confermata con «Crea «…»» (già nella forma di `normalize`). */
  onCreate: (value: string) => void | Promise<void>;
  normalize?: (v: string) => string;
  placeholder?: string;
  ariaLabel?: string;
  /** Classi del campo */
  className?: string;
  /** Classi del contenitore (larghezza nella riga) */
  wrapperClassName?: string;
}

const lower = (v: string) => v.trim().toLocaleLowerCase("it");

export function SuggestCombobox({
  value,
  onChange,
  options,
  onCreate,
  normalize,
  placeholder,
  ariaLabel,
  className = "",
  wrapperClassName = "relative min-w-0 flex-1",
}: Props) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const typed = value.trim();
  const candidate = typed ? (normalize ? normalize(typed) : typed) : "";
  const key = lower(candidate);
  const exactMatch = key ? options.find((o) => lower(o) === key) : undefined;
  const query = lower(typed);
  const filtered = query
    ? options.filter((o) => lower(o).includes(query) || o === exactMatch)
    : options;
  // La voce esatta (anche se ci si arriva da un alias, «gr» → «g») va in cima
  const items = exactMatch ? [exactMatch, ...filtered.filter((o) => o !== exactMatch)] : filtered;
  const showAdd = !!candidate && !exactMatch;

  const selectItem = (item: string) => {
    onChange(item);
    setOpen(false);
  };

  const handleAdd = async () => {
    if (!candidate || adding) return;
    setAdding(true);
    try {
      await onCreate(candidate);
      onChange(candidate);
      setOpen(false);
    } finally {
      setAdding(false);
    }
  };

  /** Uscendo dal campo: un testo uguale a una voce esistente ne prende la grafia, uno nuovo passa
   *  comunque da `normalize` (è la forma con cui verrà salvato) */
  const handleBlur = () => {
    const target = exactMatch ?? (normalize && typed ? candidate : null);
    if (target && target !== value) onChange(target);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const hasItems = items.length > 0 || showAdd;

  return (
    <div ref={containerRef} className={wrapperClassName}>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={handleBlur}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className={clsx("w-full", className)}
        autoComplete="off"
      />
      {open && hasItems && (
        <div className={dropdownCls}>
          {items.slice(0, 25).map((item) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                selectItem(item);
              }}
              className={dropdownItemCls}
            >
              {item}
            </button>
          ))}
          {showAdd && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                void handleAdd();
              }}
              disabled={adding}
              className={clsx(dropdownItemCls, dropdownNewCls)}
            >
              <Plus aria-hidden />
              {adding ? "Aggiunta…" : `Crea «${candidate}»`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
