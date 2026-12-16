-- CreateTable: «Sto cucinando» per account admin (lib/cooking-session.ts), una riga per account.
CREATE TABLE "AdminCookingSession" (
    "adminId" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminCookingSession_pkey" PRIMARY KEY ("adminId")
);

-- AddForeignKey
ALTER TABLE "AdminCookingSession" ADD CONSTRAINT "AdminCookingSession_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase: RLS attivo senza policy, come le altre tabelle (l'app usa il ruolo proprietario)
ALTER TABLE "AdminCookingSession" ENABLE ROW LEVEL SECURITY;
