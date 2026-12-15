-- CreateTable: spunte «comprato» della lista spesa di un menù (lib/shopping-checked.ts).
-- Una riga per menù, condivisa fra gli account admin.
CREATE TABLE "MenuShoppingCheck" (
    "menuId" INTEGER NOT NULL,
    "keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuShoppingCheck_pkey" PRIMARY KEY ("menuId")
);

-- AddForeignKey
ALTER TABLE "MenuShoppingCheck" ADD CONSTRAINT "MenuShoppingCheck_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "Menu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase: RLS attivo senza policy, come le altre tabelle (l'app usa il ruolo proprietario)
ALTER TABLE "MenuShoppingCheck" ENABLE ROW LEVEL SECURITY;
