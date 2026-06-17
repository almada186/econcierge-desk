// Compresión ligera de imágenes en el cliente (Canvas API) antes de subir,
// para mitigar redes lentas / alta latencia al enviar fotos pesadas.

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0..1 (ignorado por PNG)
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function swapExt(name: string, mime: string): string {
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const base = name.replace(/\.[^./\\]+$/, "");
  return `${base}.${ext}`;
}

export async function compressImage(
  file: File,
  opts: CompressOptions = {},
): Promise<File> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }
  const { maxWidth = 1280, maxHeight = 1280, quality = 0.7 } = opts;

  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    } as ImageBitmapOptions);

    const ratio = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
    const w = Math.max(1, Math.round(bitmap.width * ratio));
    const h = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    // Restringe la salida a un MIME admitido por el bucket.
    const outType = IMAGE_TYPES.includes(file.type) ? file.type : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outType, quality),
    );
    if (!blob || blob.size >= file.size) return file; // no empeorar

    return new File([blob], swapExt(file.name, outType), {
      type: outType,
      lastModified: Date.now(),
    });
  } catch {
    return file; // ante cualquier fallo, sube el original
  }
}
