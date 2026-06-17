// Worker de escalado para desarrollo local — alternativa a pg_cron.
// Invoca la RPC `escalate_pending_orders()` (service_role) cada INTERVAL ms,
// garantizando el flujo T+N de forma autónoma sin pg_cron en Supabase local.
//
// Uso:   node scripts/escalation-worker.mjs
// Stop:  Ctrl-C  (o se detiene con `dev:all`).
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./_env.mjs";

const INTERVAL_MS = Number(process.env.ESCALATION_INTERVAL_MS ?? 60_000);
const { url, serviceKey } = loadEnv();

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function ts() {
  return new Date().toISOString().slice(11, 19);
}

let running = false;
async function tick() {
  if (running) return; // evita solapamiento si una pasada se demora
  running = true;
  try {
    const { data, error } = await admin.rpc("escalate_pending_orders");
    if (error) {
      console.error(`[${ts()}] ⚠ escalado falló: ${error.message}`);
    } else if (data > 0) {
      console.log(`[${ts()}] ⏫ ${data} pedido(s) escalado(s)`);
    } else {
      console.log(`[${ts()}] · sin pedidos vencidos`);
    }
  } catch (e) {
    console.error(`[${ts()}] ⚠ ${e.message}`);
  } finally {
    running = false;
  }
}

console.log(
  `Worker de escalado activo · cada ${INTERVAL_MS / 1000}s · ${url}\n` +
    "Invoca escalate_pending_orders() (service_role). Ctrl-C para detener.",
);

await tick(); // primera pasada inmediata
const timer = setInterval(tick, INTERVAL_MS);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    clearInterval(timer);
    console.log("\nWorker de escalado detenido.");
    process.exit(0);
  });
}
