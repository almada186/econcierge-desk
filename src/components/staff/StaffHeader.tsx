"use client";

import { cn } from "@/lib/utils/cn";
import type { Department } from "@/types/models";

interface StaffHeaderProps {
  staffName: string | null;
  departments: Department[];
  allDepartments: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSignOut: () => void;
}

export function StaffHeader({
  staffName,
  departments,
  allDepartments,
  soundEnabled,
  onToggleSound,
  onSignOut,
}: StaffHeaderProps) {
  const scope = allDepartments
    ? "Todos los departamentos"
    : departments.map((d) => d.name).join(" · ") || "Sin departamento";

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-neutral-900">
            {staffName ?? "Operario"}
          </p>
          <p className="truncate text-sm text-neutral-500">{scope}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? "Silenciar alertas" : "Activar alertas"}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-xl text-xl",
              soundEnabled
                ? "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-500",
            )}
          >
            {soundEnabled ? "🔔" : "🔕"}
          </button>
          <button
            onClick={onSignOut}
            className="rounded-xl bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-700"
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
