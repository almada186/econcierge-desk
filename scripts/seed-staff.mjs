// Crea usuarios de staff de demo (auth + profile + staff_roles).
// Uso: node scripts/seed-staff.mjs
// Toma las claves vía loadEnv(): .env.local con fallback a process.env (CI).
import { createClient } from "@supabase/supabase-js";
import { loadEnv, HOTEL_ID } from "./_env.mjs";

const HOTEL = HOTEL_ID;

// loadEnv lee .env.local si existe y, si no, cae a process.env (entorno de CI).
const { url, serviceKey } = loadEnv();

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Departamentos del hotel por nombre.
const { data: depts } = await admin
  .from("departments")
  .select("id,name")
  .eq("hotel_id", HOTEL);
const deptByName = Object.fromEntries(depts.map((d) => [d.name, d.id]));

// Operarios a sembrar: [email, password, full_name, departmentName|null, role]
const STAFF = [
  ["housekeeping@demo.local", "demo1234", "Operario Housekeeping", "Housekeeping", "staff"],
  ["restaurant@demo.local", "demo1234", "Operario Restaurant", "Restaurant", "staff"],
  ["supervisor@demo.local", "demo1234", "Supervisor", null, "supervisor"],
  ["admin@demo.local", "demo1234", "Administrador", null, "admin"],
];

async function findUserByEmail(email) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data.users.find((u) => u.email === email) ?? null;
}

for (const [email, password, fullName, deptName, role] of STAFF) {
  let userId;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error) {
    const existing = await findUserByEmail(email);
    if (!existing) {
      console.error(`✗ ${email}: ${created.error.message}`);
      continue;
    }
    userId = existing.id;
  } else {
    userId = created.data.user.id;
  }

  const departmentId = deptName ? deptByName[deptName] : null;

  await admin.from("profiles").upsert({
    id: userId,
    hotel_id: HOTEL,
    full_name: fullName,
    default_department_id: departmentId,
  });

  // Evita duplicar el rol si ya existe.
  const { data: existingRoles } = await admin
    .from("staff_roles")
    .select("id")
    .eq("profile_id", userId)
    .eq("role", role);
  if (!existingRoles || existingRoles.length === 0) {
    await admin
      .from("staff_roles")
      .insert({ profile_id: userId, department_id: departmentId, role });
  }

  console.log(`✓ ${email} (${role}${deptName ? " · " + deptName : " · todos"})`);
}

console.log("\nStaff de demo listo. Contraseña: demo1234");
process.exit(0);
