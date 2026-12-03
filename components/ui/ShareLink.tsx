"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Toast } from "@/components/ds/Feedback";

/**
 * «Condividi link» delle testate di ricetta e menù (03/12/2026). Da app installata non c'è la
 * barra dell'indirizzo: senza questa voce il link di una pagina non si poteva prendere.
 * Dove c'è `navigator.share` (iPhone, iPad, Android) apre il foglio di condivisione del sistema;
 * altrove (PC) copia il link e mostra l'avviso 10.2 «Link copiato».
 * ⚠️ `share()` va chiamata dentro il tocco: iOS rifiuta `navigator.share` fuori da un gesto.
 */
export function useShareLink(title: string) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);

  const share = () => {
    const url = window.location.origin + window.location.pathname; // senza ancore né parametri
    if (typeof navigator.share === "function") {
      void navigator.share({ title, url }).catch(() => {}); // annullato dall'utente: niente da fare
      return;
    }
    void navigator.clipboard
      ?.writeText(url)
      .then(() => setCopied(true))
      .catch(() => {});
  };

  const toast =
    copied && typeof document !== "undefined"
      ? createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabs-h,3.75rem)+env(safe-area-inset-bottom,0px)+1rem)] z-[60] flex justify-center px-4 min-[700px]:bottom-6">
            <Toast>Link copiato</Toast>
          </div>,
          document.body,
        )
      : null;

  return { share, toast };
}
