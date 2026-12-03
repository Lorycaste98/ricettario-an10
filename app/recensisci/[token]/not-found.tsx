import { Link2Off } from "lucide-react";
import { ReviewPageHeader } from "@/components/menu/ReviewPageHeader";

/** Link dei voti non valido (token sbagliato, copiato a metà, menù tolto): solo il logo, niente inviti a votare */
export default function RecensisciNotFound() {
  return (
    <div className="ds min-h-dvh bg-blu-50 text-blu-950">
      <ReviewPageHeader />
      <section className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-2 px-5 text-center">
        <span className="mb-2 flex size-14 items-center justify-center rounded-full bg-blu-100 text-blu-800">
          <Link2Off className="size-7" aria-hidden />
        </span>
        <h1 className="text-[1.375rem] font-bold">Questo link non vale più</h1>
        <p className="max-w-[32ch] text-grigio">
          Forse il menù è stato tolto o il link è stato copiato a metà. Chiedi a chi ti ha invitato di rimandartelo: basta rispondere al messaggio con cui l&apos;hai ricevuto.
        </p>
      </section>
    </div>
  );
}
