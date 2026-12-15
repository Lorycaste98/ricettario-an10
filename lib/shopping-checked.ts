"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useLocalStore } from "@/lib/local-store";
import { EMPTY_SHOPPING_CHECKED, parseShoppingChecked, serializeShoppingChecked, shoppingCheckedKey } from "@/lib/shopping-list";

// Spunte «comprato» della lista spesa di un menù (15/12/2026).
//  - admin → a DB per menù (`MenuShoppingCheck`, GET/PUT /api/menus/[id]/shopping): le spunte
//    messe sul PC si vedono sul telefono. Una riga per menù, condivisa fra gli account admin.
//  - visitatore (o API non disponibile) → localStorage del dispositivo, come prima.
// Il localStorage resta comunque aggiornato a ogni modifica: fa da copia se l'API non risponde.
// Al primo caricamento di un menù che a DB non ha ancora spunte, quelle rimaste nel dispositivo
// vengono caricate a DB (una volta sola), così chi aveva già spuntato non perde niente.
//
// Store module-level per menuId (stesso schema di lib/recipe-progress.ts): la lista del dettaglio
// e la scheda del prossimo servizio leggono gli stessi dati con un solo fetch.

const SAVE_DEBOUNCE_MS = 600;

const serverChecked = new Map<number, ReadonlySet<string>>();
const requested = new Set<number>();
const pending = new Map<number, string[]>();
const saveTimers = new Map<number, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function publish(menuId: number, keys: ReadonlySet<string>) {
  serverChecked.set(menuId, keys);
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function put(menuId: number, keys: string[], keepalive = false) {
  return fetch(`/api/menus/${menuId}/shopping`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keys }),
    keepalive,
  }).catch(() => undefined);
}

function flush(menuId: number, keepalive = false) {
  const keys = pending.get(menuId);
  if (!keys) return;
  pending.delete(menuId);
  clearTimeout(saveTimers.get(menuId));
  saveTimers.delete(menuId);
  void put(menuId, keys, keepalive);
}

export function useShoppingChecked(menuId: number): [checked: ReadonlySet<string>, setChecked: (next: ReadonlySet<string>) => void] {
  const { isAdmin, loading } = useAuth();
  const [local, writeLocal] = useLocalStore<ReadonlySet<string>>(
    shoppingCheckedKey(menuId),
    EMPTY_SHOPPING_CHECKED,
    parseShoppingChecked,
    serializeShoppingChecked
  );
  const server = useSyncExternalStore(
    subscribe,
    () => serverChecked.get(menuId) ?? null,
    () => null
  );

  // Primo caricamento del menù (una volta per pagina): spunte a DB, o import di quelle locali
  useEffect(() => {
    if (loading || !isAdmin || requested.has(menuId)) return;
    requested.add(menuId);
    fetch(`/api/menus/${menuId}/shopping`)
      .then((r) => (r.ok ? (r.json() as Promise<{ keys: string[]; saved: boolean }>) : null))
      .then((data) => {
        if (!data) {
          requested.delete(menuId); // API non disponibile: si resta sul dispositivo, si riprova alla prossima visita
          return;
        }
        if (pending.has(menuId)) return; // modificato nel frattempo: lo stato in memoria è più nuovo
        if (!data.saved && local.size > 0) {
          publish(menuId, new Set(local));
          void put(menuId, [...local]);
          return;
        }
        const keys = new Set(data.keys);
        publish(menuId, keys);
        writeLocal(keys);
      })
      .catch(() => requested.delete(menuId));
    // `local`/`writeLocal` letti solo al primo caricamento: non devono rifare il fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isAdmin, menuId]);

  useEffect(() => {
    const onHide = () => flush(menuId, true);
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      flush(menuId, true);
    };
  }, [menuId]);

  const setChecked = useCallback(
    (next: ReadonlySet<string>) => {
      writeLocal(next);
      if (isAdmin && serverChecked.has(menuId)) {
        publish(menuId, new Set(next));
        pending.set(menuId, [...next]);
        clearTimeout(saveTimers.get(menuId));
        saveTimers.set(menuId, setTimeout(() => flush(menuId), SAVE_DEBOUNCE_MS));
      }
    },
    [isAdmin, menuId, writeLocal]
  );

  return [isAdmin && server ? server : local, setChecked];
}
