import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Endpoint de escalado de respaldo (alternativa al worker local y a pg_cron).
// Pensado para un cron externo (Vercel Cron / Supabase Scheduled Function) que
// invoque la RPC cada minuto. Usa la service_role: SIEMPRE en el servidor.
//
// Protección opziona: si CRON_SECRET está definido, se exige el header
// `Authorization: Bearer <CRON_SECRET>` (Vercel Cron lo envía automáticamente).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function runEscalation(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "no autorizado" }, { status: 401 });
    }
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("escalate_pending_orders");
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, escalated: data ?? 0 });
}

export async function GET(req: Request) {
  return runEscalation(req);
}

export async function POST(req: Request) {
  return runEscalation(req);
}
