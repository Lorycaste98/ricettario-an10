"use client";

import { useEffect, useState, type CSSProperties } from "react";

/**
 * Scorrimento delle schede con le **sfumature ai lati**: a destra finché ci sono altre schede
 * oltre il bordo, a sinistra quando si è scorso. Così si capisce che la fila continua.
 */
/** `fade` = larghezza della sfumatura (sulle schede grandi basta un accenno) */
export function useScrollEdges(count: number, fade = "2.25rem") {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft > 4;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((p) => (p.start === start && p.end === end ? p : { start, end }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const c of el.children) ro.observe(c);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [el, count]);
  const mask =
    edges.start || edges.end
      ? `linear-gradient(to right, ${edges.start ? `transparent, #000 ${fade}` : "#000"}, ${edges.end ? `#000 calc(100% - ${fade}), transparent` : "#000"})`
      : undefined;
  const style: CSSProperties | undefined = mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined;
  return [setEl, style] as const;
}
