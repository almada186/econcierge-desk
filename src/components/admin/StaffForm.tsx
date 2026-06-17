"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { AppRole, Department } from "@/types/models";
import type { NewStaffInput } from "@/hooks/useAdminStaff";

interface Props {
  departments: Department[];
  saving: boolean;
  error?: string | null;
  onSubmit: (input: NewStaffInput) => void;
}

const inputCls =
  "min-h-touch w-full rounded-xl border border-neutral-300 px-3 outline-none focus:border-neutral-900";

export function StaffForm({ departments, saving, error, onSubmit }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("staff");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");

  // Supervisor/admin abarcan todos los departamentos (department_id = null).
  const needsDept = role === "staff";
  const valid =
    fullName.trim() &&
    email.trim() &&
    password.length >= 8 &&
    (!needsDept || departmentId);

  function submit() {
    onSubmit({
      email: email.trim(),
      password,
      full_name: fullName.trim(),
      department_id: needsDept ? departmentId : null,
      role,
    });
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <h3 className="mb-3 font-bold text-neutral-900">Alta de personal</h3>
      <div className="space-y-3">
        <input
          className={inputCls}
          placeholder="Nombre completo"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <input
          className={inputCls}
          type="email"
          placeholder="Email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className={inputCls}
          type="password"
          placeholder="Contraseña (mín. 8)"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <label className="block">
          <span className="text-sm font-medium text-neutral-600">Rol</span>
          <select
            className={inputCls}
            value={role}
            onChange={(e) => setRole(e.target.value as AppRole)}
          >
            <option value="staff">Staff (operario)</option>
            <option value="supervisor">Supervisor (todos)</option>
            <option value="admin">Admin</option>
          </select>
        </label>

        {needsDept && (
          <label className="block">
            <span className="text-sm font-medium text-neutral-600">
              Departamento
            </span>
            <select
              className={inputCls}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        <Button onClick={submit} disabled={!valid} loading={saving}>
          Crear usuario
        </Button>
      </div>
    </div>
  );
}
