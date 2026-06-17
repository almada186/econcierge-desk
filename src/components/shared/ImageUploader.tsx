"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/utils/image";
import { cn } from "@/lib/utils/cn";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

interface ImageUploaderProps {
  onChange: (file: File | null) => void;
  disabled?: boolean;
  uploading?: boolean;
  progress?: number; // 0..100 durante la subida
}

// Entrada de imágenes mobile-first: abre la cámara trasera en móvil, comprime
// en cliente (Canvas) antes de exponer el archivo, y muestra preview + progreso.
export function ImageUploader({
  onChange,
  disabled = false,
  uploading = false,
  progress = 0,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [sizeKb, setSizeKb] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite re-seleccionar el mismo archivo
    if (!file) return;
    setError(null);

    if (!ACCEPTED.includes(file.type)) {
      setError("Formato no admitido. Usa JPG, PNG o WEBP.");
      return;
    }

    setOptimizing(true);
    const compressed = await compressImage(file, { maxWidth: 1280, quality: 0.7 });
    setOptimizing(false);

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(compressed));
    setSizeKb(Math.round(compressed.size / 1024));
    onChange(compressed);
  }

  function clear() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSizeKb(null);
    setError(null);
    onChange(null);
  }

  const busy = disabled || uploading || optimizing;

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onPick}
        disabled={busy}
      />

      {!previewUrl ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-neutral-300 bg-neutral-50 text-neutral-500 active:bg-neutral-100 disabled:opacity-60"
        >
          <span className="text-4xl">{optimizing ? "⏳" : "📷"}</span>
          <span className="font-semibold">
            {optimizing ? "Optimizando imagen…" : "Tomar o elegir foto"}
          </span>
          <span className="text-xs text-neutral-400">JPG, PNG o WEBP</span>
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-3xl border border-neutral-200">
          {/* preview local (objectURL): img normal para evitar el optimizador */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Evidencia"
            className="h-56 w-full object-cover"
          />
          {!uploading && (
            <button
              type="button"
              onClick={clear}
              className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-sm font-medium text-white"
            >
              Cambiar
            </button>
          )}
          {sizeKb !== null && (
            <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
              {sizeKb} KB
            </span>
          )}
        </div>
      )}

      {uploading && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
            <div
              className={cn(
                "h-full rounded-full bg-neutral-900 transition-[width] duration-200",
              )}
              style={{ width: `${Math.max(5, progress)}%` }}
            />
          </div>
          <p className="text-center text-xs text-neutral-500">
            Subiendo… {progress}%
          </p>
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
