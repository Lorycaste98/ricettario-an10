-- Ore fissate sui singoli passi della modalità cucina (lib/cook-timeline.ts): { n, at: { "<indice>": ISO } }
ALTER TABLE "MenuRecipe" ADD COLUMN "stepPins" JSONB;
