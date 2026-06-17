import type { SupabaseClient } from "@supabase/supabase-js";

// Sube un archivo a Supabase Storage con progreso real (XHR), ya que el SDK no
// expone onUploadProgress. Usa el token de la sesión actual (staff o huésped).
export interface UploadArgs {
  supabase: SupabaseClient;
  bucket: string;
  path: string;
  file: File;
  onProgress?: (percent: number) => void;
}

function parseError(body: string): string | null {
  try {
    const j = JSON.parse(body);
    return j.message || j.error || null;
  } catch {
    return null;
  }
}

export async function uploadWithProgress({
  supabase,
  bucket,
  path,
  file,
  onProgress,
}: UploadArgs): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Sesión no disponible para subir el archivo.");

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const url = `${base}/storage/v1/object/${bucket}/${path}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=3600");
    if (file.type) xhr.setRequestHeader("content-type", file.type);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else
        reject(
          new Error(
            parseError(xhr.responseText) || `Error de subida (${xhr.status})`,
          ),
        );
    };
    xhr.onerror = () => reject(new Error("Error de red al subir el archivo."));
    xhr.send(file);
  });
}
