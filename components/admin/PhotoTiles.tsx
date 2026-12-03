"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { clsx } from "clsx";
import { ImagePlus, X } from "lucide-react";
import { uploadToCloudinary } from "@/lib/upload";

/*
 * 11.5 · foto dei form di Gestione (ricetta e menù): tessere quadrate, «Aggiungi» tratteggiata che
 * sceglie un file e lo carica su Cloudinary (rimpicciolito prima dell'invio: `lib/upload.ts`).
 */

export const photoTileCls = "relative size-[4.75rem] shrink-0 overflow-hidden rounded-[0.75rem]";

/** Tessera tratteggiata «Aggiungi»: sceglie un file e lo carica su Cloudinary */
export function PhotoAddTile({ onUrl, label = "Aggiungi" }: { onUrl: (url: string) => void; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      onUrl(await uploadToCloudinary(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Caricamento della foto non riuscito");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleChange} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className={clsx(
          photoTileCls,
          "flex flex-col items-center justify-center gap-1 border-2 border-dashed border-blu-250 bg-blu-100 text-[0.6875rem] font-semibold text-blu-800 transition-colors hover:bg-blu-120 disabled:cursor-wait"
        )}
      >
        <ImagePlus className={clsx("size-5", uploading && "animate-pulse motion-reduce:animate-none")} aria-hidden />
        {uploading ? "Carico…" : label}
      </button>
      {uploadError && <p className="basis-full text-[0.8125rem] text-rosa">{uploadError}</p>}
    </>
  );
}

/** Tessera di una foto già caricata, con la ✕ rosa per toglierla */
export function PhotoTile({ src, onRemove, removeLabel = "Togli la foto" }: { src: string; onRemove: () => void; removeLabel?: string }) {
  return (
    <div className={clsx(photoTileCls, "bg-blu-100")}>
      {/* un indirizzo incollato a mano può stare fuori dai domini di next.config: lì niente ottimizzazione (che darebbe errore) */}
      <Image src={src} alt="" fill className="object-cover" sizes="80px" unoptimized={!src.startsWith("https://res.cloudinary.com/")} />
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        title={removeLabel}
        className="absolute top-1 right-1 inline-flex size-6 items-center justify-center rounded-full bg-white text-rosa shadow-[0_1px_3px_oklch(25%_0.038_228/.25)] hover:bg-rosa-50"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
