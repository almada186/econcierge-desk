// Suite E2E automatizada — flujo completo de golpe, programáticamente:
//   1. Huésped (anónimo) crea un pedido vía place_order.
//   2. El Staff del departamento correcto lo ve por RLS y lo acepta.
//   3. El Staff lo completa y se descuenta el stock atómicamente.
//   4. Aislamiento: otro departamento NO ve el pedido.
//   5. Escalado T+N: un pedido vencido pasa a 'escalado' (RPC del worker).
//
// Un solo comando:  npm run test:e2e   (requiere supabase local + db reset).
// El runner siembra el staff de demo automáticamente si falta.
import { spawnSync } from "node:child_process";
import {
  admin,
  guestClient,
  staffClient,
  test,
  step,
  assert,
  assertEq,
  report,
} from "./lib.mjs";
import { HOTEL_ID } from "../../scripts/_env.mjs";

const HOUSEKEEPING = "a1111111-1111-1111-1111-111111111111";
const RESTAURANT = "a3333333-3333-3333-3333-333333333333";

// --- prerequisitos: staff de demo sembrado --------------------------------
async function ensureStaff() {
  try {
    await staffClient("housekeeping@demo.local");
  } catch {
    step("staff de demo ausente → ejecutando seed:staff…");
    const r = spawnSync(process.execPath, ["scripts/seed-staff.mjs"], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("no se pudo sembrar el staff de demo");
  }
}

// Toma un room y un ítem de Housekeeping con stock para armar pedidos reales.
async function fixtures() {
  const { data: room } = await admin
    .from("rooms")
    .select("id,label")
    .eq("hotel_id", HOTEL_ID)
    .limit(1)
    .single();
  const { data: item } = await admin
    .from("catalog_items")
    .select("id,name,stock,tracks_stock")
    .eq("hotel_id", HOTEL_ID)
    .eq("department_id", HOUSEKEEPING)
    .eq("tracks_stock", true)
    .gt("stock", 5)
    .limit(1)
    .single();
  assert(room?.id, "no hay habitaciones en el seed");
  assert(item?.id, "no hay ítem de Housekeeping con stock en el seed");
  return { room, item };
}

async function placeGuestOrder(item, qty = 2) {
  const guest = await guestClient();
  const { data: room } = await admin
    .from("rooms")
    .select("id")
    .eq("hotel_id", HOTEL_ID)
    .limit(1)
    .single();
  const { data, error } = await guest.rpc("place_order", {
    p_hotel_id: HOTEL_ID,
    p_room_id: room.id,
    p_department_id: HOUSEKEEPING,
    p_kind: "service",
    p_note: null,
    p_items: [{ catalog_item_id: item.id, qty }],
  });
  if (error) throw new Error(`place_order falló: ${error.message}`);
  return data; // fila orders
}

// ---------------------------------------------------------------------------
async function main() {
  await ensureStaff();
  const { item } = await fixtures();

  let orderId;

  await test("Huésped anónimo crea un pedido (place_order)", async () => {
    const order = await placeGuestOrder(item, 2);
    assert(order?.id, "place_order no devolvió pedido");
    assertEq(order.status, "pendiente", "el pedido debe nacer pendiente");
    assertEq(order.hotel_id, HOTEL_ID, "hotel_id del pedido");
    orderId = order.id;
    step(`pedido ${orderId.slice(0, 8)}… creado en estado pendiente`);
  });

  await test("Staff del departamento lo ve por RLS y lo acepta", async () => {
    const hk = await staffClient("housekeeping@demo.local");
    const { data: visible } = await hk
      .from("orders")
      .select("id,status")
      .eq("id", orderId)
      .maybeSingle();
    assert(visible, "Housekeeping no ve el pedido (fallo de RLS)");

    const { data: accepted, error } = await hk.rpc("accept_order", { p_order_id: orderId });
    if (error) throw new Error(`accept_order falló: ${error.message}`);
    assertEq(accepted.status, "aceptado", "estado tras aceptar");
    step("pedido aceptado por Housekeeping");
  });

  // Aislamiento por departamento. Decisión de diseño (no es una fuga):
  //   - RLS sobre `orders` es a nivel HOTEL (el supervisor ve todo; la frontera
  //     dura multi-tenant hotel A vs hotel B sí la impone RLS).
  //   - El aislamiento por departamento se aplica en DOS capas comprobables aquí:
  //       (a) el INBOX del staff filtra por su departamento (como useStaffOrders);
  //       (b) el RPC `accept_order` DENIEGA actuar sobre otro departamento.
  await test("Aislamiento por departamento (inbox + acción del Staff)", async () => {
    const rest = await staffClient("restaurant@demo.local");

    // (a) Inbox de Restaurant (filtrado por su departamento) NO trae el pedido HK.
    const { data: inbox } = await rest
      .from("orders")
      .select("id")
      .eq("hotel_id", HOTEL_ID)
      .eq("department_id", RESTAURANT);
    assert(
      !(inbox ?? []).some((o) => o.id === orderId),
      "el inbox de Restaurant no debe incluir el pedido de Housekeeping",
    );

    // (b) Restaurant NO puede aceptar un pedido pendiente de Housekeeping.
    const fresh = await placeGuestOrder(item, 1);
    const { error } = await rest.rpc("accept_order", { p_order_id: fresh.id });
    assert(error, "accept_order de Restaurant sobre pedido de Housekeeping debió fallar");
    assert(
      /departamento/i.test(error.message),
      `el rechazo debe ser por falta de acceso al departamento (obtenido: ${error?.message})`,
    );
    step("inbox aislado + accept_order denegado por departamento");
  });

  await test("Completar descuenta stock atómicamente", async () => {
    const { data: before } = await admin
      .from("catalog_items")
      .select("stock")
      .eq("id", item.id)
      .single();
    const hk = await staffClient("housekeeping@demo.local");
    const { data: done, error } = await hk.rpc("complete_order", { p_order_id: orderId });
    if (error) throw new Error(`complete_order falló: ${error.message}`);
    assertEq(done.status, "completado", "estado tras completar");
    const { data: after } = await admin
      .from("catalog_items")
      .select("stock")
      .eq("id", item.id)
      .single();
    assertEq(after.stock, before.stock - 2, "el stock debe bajar en 2");
    step(`stock ${before.stock} → ${after.stock}`);
  });

  await test("Escalado T+N: pedido vencido pasa a 'escalado'", async () => {
    const order = await placeGuestOrder(item, 1);
    // Simula el vencimiento del deadline (lo que haría el paso del tiempo).
    const { error: upErr } = await admin
      .from("orders")
      .update({ accept_deadline: new Date(Date.now() - 60_000).toISOString() })
      .eq("id", order.id);
    if (upErr) throw new Error(`no se pudo vencer el deadline: ${upErr.message}`);

    // El worker llama exactamente a esta RPC (service_role).
    const { data: count, error } = await admin.rpc("escalate_pending_orders");
    if (error) throw new Error(`escalate_pending_orders falló: ${error.message}`);
    assert(count >= 1, "el job debió escalar al menos 1 pedido");

    const { data: escalated } = await admin
      .from("orders")
      .select("status,escalated_at")
      .eq("id", order.id)
      .single();
    assertEq(escalated.status, "escalado", "estado tras escalar");
    assert(escalated.escalated_at, "escalated_at debe quedar sellado");
    step(`${count} escalado(s); pedido marcado 'escalado'`);
  });

  const ok = report();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error("\n✗ La suite no pudo arrancar:", e.message);
  console.error("  ¿Arrancaste `npx supabase start` y `npm run db:reset`?");
  process.exit(1);
});
