import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { guestMenuByToken } from "@/lib/guest-menu";
import { Replay } from "./Replay";

export const metadata: Metadata = { title: "Prova link ospiti", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** PROVA (02/12/2026): il link come busta che si apre e foglio che si spiega. Mai in produzione; da togliere dopo la scelta */
export default async function ProvaOspitiPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { t } = await searchParams;
  const tokens = { natale: "94037b2e-1423-491b-a412-d6aaa26cbd35", compleanno: "e15e9875-b2a4-45c2-96eb-444be36e37e0" };
  const d = await guestMenuByToken(t === "compleanno" ? tokens.compleanno : tokens.natale);
  if (!d) notFound();
  return <Replay menu={d.menu} sheet={t === "evento" ? { ...d.sheet, theme: "evento" } : d.sheet} />;
}
