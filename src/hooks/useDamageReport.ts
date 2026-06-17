"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { uploadWithProgress } from "@/lib/storage/upload";

const BUCKET = "damage-evidences";

export type DamageStage =
  | "idle"
  | "uploading"
  | "saving"
  | "done"
  | "error";

export interface SubmitDamageArgs {
  hotelId: string;
  orderId: string;
  file: File; // ya comprimido por ImageUploader
}

// Orquesta el guardado del reporte: 1) sube la imagen, 2) inserta el registro
// en damage_reports. Si el insert falla, BORRA el archivo huérfano del Storage
// para mantener la integridad (try/catch robusto).
export function useDamageReport() {
  const [stage, setStage] = useState<DamageStage>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStage("idle");
    setProgress(0);
    setError(null);
  }, []);

  const submit = useCallback(
    async ({ hotelId, orderId, file }: SubmitDamageArgs): Promise<string> => {
      const supabase = createClient();
      setError(null);
      let uploadedPath: string | null = null;

      try {
        const ext =
          file.type === "image/png"
            ? "png"
            : file.type === "image/webp"
              ? "webp"
              : "jpg";
        const path = `${hotelId}/${orderId}/${crypto.randomUUID()}.${ext}`;

        setStage("uploading");
        setProgress(0);
        await uploadWithProgress({
          supabase,
          bucket: BUCKET,
          path,
          file,
          onProgress: setProgress,
        });
        uploadedPath = path;

        setStage("saving");
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error: dbError } = await supabase.from("damage_reports").insert({
          hotel_id: hotelId,
          order_id: orderId,
          storage_path: path,
          created_by: user?.id ?? null,
        });
        if (dbError) throw dbError;

        setStage("done");
        setProgress(100);
        return path;
      } catch (e) {
        // Integridad: si la imagen se subió pero el insert falló, eliminarla.
        if (uploadedPath) {
          try {
            await supabase.storage.from(BUCKET).remove([uploadedPath]);
          } catch {
            /* best effort: el huérfano puede limpiarse luego por lifecycle */
          }
        }
        const msg =
          e instanceof Error ? e.message : "No se pudo guardar el reporte.";
        setStage("error");
        setError(msg);
        throw e;
      }
    },
    [],
  );

  const busy = stage === "uploading" || stage === "saving";
  return { submit, reset, stage, progress, error, busy };
}
