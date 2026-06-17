"use client";

import { cn } from "@/lib/utils/cn";
import { formatElapsed } from "@/lib/utils/time";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { StaffOrder } from "@/types/models";

interface StaffOrderCardProps {
  order: StaffOrder;
  busy: boolean;
  errorMessage?: string | null;
  onAccept: () => void;
  onComplete: () => void;
  onAttachEvidence: () => void;
}

// Tarjeta de pedido para el operario, con un botón de acción gigante (≥64px).
export function StaffOrderCard({
  order,
  busy,
  errorMessage,
  onAccept,
  onComplete,
  onAttachEvidence,
}: StaffOrderCardProps) {
  const escalated = order.status === "escalado";
  const canAccept = order.status === "pendiente" || escalated;
  const isDamage = order.kind === "damage_report";
  const evidenceCount = order.evidence?.[0]?.count ?? 0;

  return (
    <article
      className={cn(
        "rounded-3xl border bg-white p-4 shadow-sm",
        escalated ? "border-red-400 ring-2 ring-red-200" : "border-neutral-200",
      )}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xl font-bold text-neutral-900">
            {order.room?.label ?? "Habitación"}
          </p>
          <p className="text-sm text-neutral-500">
            {formatElapsed(order.created_at)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      {isDamage ? (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-amber-800">
          <span className="text-xl">🛠️</span>
          <span className="font-semibold">Reporte de daños</span>
          <span className="ml-auto text-sm">
            {evidenceCount > 0 ? `📷 ${evidenceCount}` : "sin foto"}
          </span>
        </div>
      ) : (
        <ul className="mb-4 space-y-1">
          {order.items.map((line, i) => (
            <li key={i} className="flex items-baseline gap-2 text-neutral-800">
              <span className="min-w-7 text-lg font-bold tabular-nums">
                {line.qty}×
              </span>
              <span className="text-base">
                {line.catalog_item?.name ?? line.unit_label ?? "Ítem"}
              </span>
            </li>
          ))}
          {evidenceCount > 0 && (
            <li className="text-sm font-medium text-neutral-500">
              📷 {evidenceCount}{" "}
              {evidenceCount === 1 ? "evidencia" : "evidencias"}
            </li>
          )}
        </ul>
      )}

      {errorMessage && (
        <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {errorMessage}
        </p>
      )}

      {canAccept ? (
        <Button
          onClick={onAccept}
          loading={busy}
          className="min-h-[64px] text-xl"
        >
          Aceptar tarea
        </Button>
      ) : (
        <Button
          onClick={onComplete}
          loading={busy}
          variant="primary"
          className="min-h-[64px] bg-green-600 text-xl hover:bg-green-700"
        >
          Finalizar tarea
        </Button>
      )}

      <button
        onClick={onAttachEvidence}
        className="mt-2 w-full rounded-2xl py-3 text-base font-semibold text-neutral-600 active:bg-neutral-100"
      >
        📷 Adjuntar evidencia
      </button>
    </article>
  );
}
