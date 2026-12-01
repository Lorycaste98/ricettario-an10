/**
 * uploadToCloudinary — caricamento di una foto dal browser (form ricetta e form menù).
 *
 *   const url = await uploadToCloudinary(file);   // secure_url da salvare nel DB
 *
 * Il server firma, il file va direttamente su Cloudinary. Due difese contro le foto giganti
 * (01/12/2026): (1) qui nel browser la foto viene **rimpicciolita** a `MAX_SIDE` px sul lato
 * lungo e ricompressa in JPEG prima di partire (meno attesa sul telefono, meno spazio occupato);
 * (2) la firma include una trasformazione in ingresso (`c_limit` + `q_auto`, vedi
 * `/api/upload`), così Cloudinary salva comunque una versione contenuta anche se il passo 1
 * non riesce (formato che il browser non sa decodificare).
 */

/** Lato lungo massimo in px: le foto più grandi a schermo sono l'hero del dettaglio e il visore */
export const MAX_SIDE = 1600;
const QUALITY = 0.85;
/** sotto questa misura (e già entro MAX_SIDE) il file parte così com'è */
const SMALL_BYTES = 600_000;

/** Foto rimpicciolita e ricompressa; se il browser non la sa leggere torna l'originale */
export async function shrinkImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  let bitmap: ImageBitmap;
  try {
    // l'orientamento EXIF (foto del telefono girate) viene applicato in decodifica
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const { width, height } = bitmap;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  if (scale === 1 && file.size <= SMALL_BYTES) {
    bitmap.close();
    return file;
  }
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  // fondo bianco: un PNG trasparente ricompresso in JPEG diventerebbe nero
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  // se la ricompressione non ha guadagnato nulla, meglio l'originale
  return blob && blob.size < file.size ? blob : file;
}

export async function uploadToCloudinary(file: File): Promise<string> {
  // 1. Chiede la firma al server
  const sigRes = await fetch("/api/upload");
  if (!sigRes.ok) {
    const body = (await sigRes.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Impossibile ottenere la firma di upload");
  }
  const { signature, timestamp, apiKey, cloudName, folder, transformation } = (await sigRes.json()) as {
    signature: string;
    timestamp: number;
    apiKey: string;
    cloudName: string;
    folder: string;
    transformation: string;
  };

  // 2. Rimpicciolisce e carica direttamente su Cloudinary
  const image = await shrinkImage(file);
  const formData = new FormData();
  formData.append("file", image, image === file ? file.name : file.name.replace(/\.[^.]+$/, "") + ".jpg");
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", folder);
  formData.append("transformation", transformation);

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: formData });
  if (!uploadRes.ok) throw new Error("Caricamento della foto non riuscito");
  const data = (await uploadRes.json()) as { secure_url: string };
  return data.secure_url;
}
