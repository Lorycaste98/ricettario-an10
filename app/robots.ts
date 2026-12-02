import type { MetadataRoute } from "next";

/**
 * Motori di ricerca (02/12/2026): niente indicizzazione voluta per ora, ma le aree riservate e i
 * link privati degli ospiti restano comunque fuori. Le anteprime dei link (WhatsApp, Messaggi…)
 * non dipendono da questo file.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: ["/admin", "/api", "/impostazioni", "/login", "/ospiti", "/recensisci", "/o/", "/v/", "/menu/*/cucina"] },
  };
}
