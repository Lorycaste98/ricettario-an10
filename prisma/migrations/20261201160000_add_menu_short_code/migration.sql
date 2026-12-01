-- Codice corto dei link per gli ospiti (/o/[code] menù, /v/[code] voti), alternativo al reviewToken.
-- Facoltativo: i menù esistenti lo ricevono da lib/short-code.ts al primo link generato.
ALTER TABLE "Menu" ADD COLUMN "shortCode" TEXT;

CREATE UNIQUE INDEX "Menu_shortCode_key" ON "Menu"("shortCode");
