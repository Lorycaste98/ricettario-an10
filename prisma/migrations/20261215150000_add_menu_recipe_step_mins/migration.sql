-- Durate dei passi cambiate per il menù (modalità cucina, lib/cook-timeline.ts): { n, mins: { "<indice>": minuti } }
ALTER TABLE "MenuRecipe" ADD COLUMN "stepMins" JSONB;
