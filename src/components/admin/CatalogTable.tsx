"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import type { AdminCatalogData } from "@/hooks/useAdminCatalog";
import type { CatalogItem } from "@/types/models";

interface Props {
  data: AdminCatalogData;
  updatingId: string | null;
  onEdit: (item: CatalogItem) => void;
  onPatch: (id: string, patch: Partial<CatalogItem>) => void;
}

export function CatalogTable({ data, updatingId, onEdit, onPatch }: Props) {
  const deptName = (id: string) =>
    data.departments.find((d) => d.id === id)?.name ?? "—";
  const catName = (id: string) =>
    data.categories.find((c) => c.id === id)?.name ?? "—";

  return (
    <div className="space-y-2">
      {data.items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "rounded-2xl border p-3",
            item.active ? "border-neutral-200 bg-white" : "border-neutral-200 bg-neutral-50 opacity-70",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-semibold text-neutral-900">
                {item.name}
              </p>
              <p className="text-xs text-neutral-500">
                {catName(item.category_id)} · {deptName(item.department_id)}
              </p>
            </div>
            <button
              onClick={() => onEdit(item)}
              className="shrink-0 rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-700"
            >
              Editar
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            {item.tracks_stock ? (
              <StockCell
                value={item.stock ?? 0}
                busy={updatingId === item.id}
                onSave={(stock) => onPatch(item.id, { stock })}
              />
            ) : (
              <span className="text-xs text-neutral-400">sin stock</span>
            )}

            <button
              onClick={() => onPatch(item.id, { active: !item.active })}
              disabled={updatingId === item.id}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-semibold",
                item.active
                  ? "bg-green-100 text-green-700"
                  : "bg-neutral-200 text-neutral-600",
              )}
            >
              {item.active ? "Activo" : "Inactivo"}
            </button>
          </div>
        </div>
      ))}
      {data.items.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-400">
          No hay servicios en el catálogo.
        </p>
      )}
    </div>
  );
}

// Edición directa de stock (impacta de inmediato en la PWA del huésped).
function StockCell({
  value,
  busy,
  onSave,
}: {
  value: number;
  busy: boolean;
  onSave: (stock: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const dirty = Number(draft) !== value;

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-neutral-500">Stock</span>
      <input
        type="number"
        min={0}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="h-9 w-20 rounded-lg border border-neutral-300 px-2 text-center tabular-nums"
      />
      <button
        onClick={() => onSave(Math.max(0, Number(draft || 0)))}
        disabled={!dirty || busy}
        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-semibold text-white disabled:bg-neutral-300"
      >
        {busy ? "…" : "Guardar"}
      </button>
    </div>
  );
}
