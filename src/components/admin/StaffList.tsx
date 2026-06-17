"use client";

import type { Department } from "@/types/models";
import type { StaffMember } from "@/hooks/useAdminStaff";

const roleLabel: Record<string, string> = {
  admin: "Admin",
  supervisor: "Supervisor",
  staff: "Staff",
};

export function StaffList({
  members,
  departments,
}: {
  members: StaffMember[];
  departments: Department[];
}) {
  const deptName = (id: string | null) =>
    id ? (departments.find((d) => d.id === id)?.name ?? "—") : "todos";

  return (
    <div className="space-y-2">
      {members.map((m) => (
        <div
          key={m.profile.id}
          className="rounded-2xl border border-neutral-200 bg-white p-3"
        >
          <p className="font-semibold text-neutral-900">
            {m.profile.full_name ?? "—"}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {m.roles.length === 0 && (
              <span className="text-xs text-neutral-400">sin rol</span>
            )}
            {m.roles.map((r) => (
              <span
                key={r.id}
                className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700"
              >
                {roleLabel[r.role] ?? r.role} · {deptName(r.department_id)}
              </span>
            ))}
          </div>
        </div>
      ))}
      {members.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-400">
          Aún no hay personal.
        </p>
      )}
    </div>
  );
}
