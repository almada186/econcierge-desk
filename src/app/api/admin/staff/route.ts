import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  full_name: z.string().min(1),
  department_id: z.string().uuid().nullable(),
  role: z.enum(["admin", "supervisor", "staff"]),
});

// POST /api/admin/staff — alta de un miembro del staff.
// Crea el auth.user (requiere service_role) + profile + staff_roles, vinculado
// al hotel del admin de la sesión. Verifica el rol admin en el servidor.
export async function POST(request: Request) {
  const supabase = createClient();

  // 1) Autenticación + autorización (admin) por cookies de sesión.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("hotel_id")
    .eq("id", user.id)
    .single();
  const { data: adminRole } = await supabase
    .from("staff_roles")
    .select("role")
    .eq("profile_id", user.id)
    .eq("role", "admin")
    .limit(1);
  if (!profile || !adminRole || adminRole.length === 0) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  // 2) Validación del cuerpo.
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }
  const input = parsed.data;
  const hotelId = (profile as { hotel_id: string }).hotel_id;

  // 3) Alta con service_role (bypassa RLS; solo en servidor).
  const admin = createAdminClient();

  const created = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (created.error) {
    return NextResponse.json(
      { error: created.error.message },
      { status: 409 },
    );
  }
  const newUserId = created.data.user.id;

  const { error: pErr } = await admin.from("profiles").insert({
    id: newUserId,
    hotel_id: hotelId,
    full_name: input.full_name,
    default_department_id: input.department_id,
  });
  if (pErr) {
    // Revertir el usuario huérfano si falla el perfil.
    await admin.auth.admin.deleteUser(newUserId).catch(() => {});
    return NextResponse.json({ error: pErr.message }, { status: 500 });
  }

  const { error: rErr } = await admin.from("staff_roles").insert({
    profile_id: newUserId,
    department_id: input.department_id,
    role: input.role,
  });
  if (rErr) {
    return NextResponse.json({ error: rErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: newUserId }, { status: 201 });
}
