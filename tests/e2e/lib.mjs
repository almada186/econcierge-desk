// Utilidades para la suite E2E: clientes Supabase, mini-harness de aserciones
// y un reporte final legible. Sin dependencias de testing (solo supabase-js).
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "../../scripts/_env.mjs";

const { url, anonKey, serviceKey } = loadEnv();

// Cliente con service_role (bypassa RLS) para preparar fixtures y validar estado.
export const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Crea un cliente nuevo por actor (cada uno con su propia sesión aislada).
export function freshClient() {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function guestClient() {
  const c = freshClient();
  const { error } = await c.auth.signInAnonymously();
  if (error) throw new Error(`login anónimo del huésped falló: ${error.message}`);
  return c;
}

export async function staffClient(email, password = "demo1234") {
  const c = freshClient();
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`login de ${email} falló: ${error.message}`);
  return c;
}

// --- mini-harness -----------------------------------------------------------
const results = [];
let current = null;

export async function test(name, fn) {
  current = { name, steps: [] };
  process.stdout.write(`\n▶ ${name}\n`);
  try {
    await fn();
    results.push({ name, ok: true });
    process.stdout.write(`  ✓ OK\n`);
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
    process.stdout.write(`  ✗ FALLO: ${e.message}\n`);
  }
}

export function step(msg) {
  process.stdout.write(`  · ${msg}\n`);
}

export function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
export function assertEq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg} (esperado: ${expected}, obtenido: ${actual})`);
  }
}

export function report() {
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  process.stdout.write("\n" + "─".repeat(52) + "\n");
  process.stdout.write("REPORTE E2E — Econcierge Desk\n");
  for (const r of results) {
    process.stdout.write(`  ${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : " — " + r.error}\n`);
  }
  process.stdout.write("─".repeat(52) + "\n");
  process.stdout.write(`  ${passed}/${results.length} pruebas en verde` + (failed ? `, ${failed} en rojo` : "") + "\n");
  return failed === 0;
}
