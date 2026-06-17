// Cargador de entorno compartido para scripts y suite E2E (sin dependencias).
// Lee .env.local con prioridad sobre las variables ya presentes en process.env.
import { readFileSync } from "node:fs";

export function loadEnv() {
  let fileEnv = {};
  try {
    fileEnv = Object.fromEntries(
      readFileSync(new URL("../.env.local", import.meta.url), "utf8")
        .split(/\r?\n/)
        .filter((l) => l && !l.startsWith("#") && l.includes("="))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
        }),
    );
  } catch {
    // sin .env.local: caemos a process.env (CI / contenedor)
  }

  const env = { ...fileEnv, ...stripUndefined(process.env) };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

  const missing = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!anonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!serviceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length) {
    throw new Error(
      `Faltan variables de entorno: ${missing.join(", ")}.\n` +
        "Copia .env.example a .env.local y ejecuta `npx supabase status` para rellenarlas.",
    );
  }

  return { url, anonKey, serviceKey };
}

function stripUndefined(obj) {
  const out = {};
  for (const k of Object.keys(obj)) if (obj[k] !== undefined && obj[k] !== "") out[k] = obj[k];
  return out;
}

export const HOTEL_ID = "11111111-1111-1111-1111-111111111111";
