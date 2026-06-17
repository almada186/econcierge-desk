// Econcierge Desk — Edge Function: escalate-orders
// Llama al RPC escalate_pending_orders() con la service_role key.
// Programar con cron (Supabase Scheduled Functions o cron de Vercel) cada minuto.
//
// Despliegue:  supabase functions deploy escalate-orders --no-verify-jwt
// Secret:      supabase secrets set SUPABASE_SERVICE_ROLE_KEY=...   (ya disponible por defecto)
//
// deno-lint-ignore-file
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (_req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase.rpc("escalate_pending_orders");

  if (error) {
    console.error("escalate_pending_orders error:", error);
    return new Response(JSON.stringify({ ok: false, error: error.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true, escalated: data }), {
    headers: { "content-type": "application/json" },
  });
});
