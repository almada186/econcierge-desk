"use client";

import { useQueryClient } from "@tanstack/react-query";
import { DamageReportForm } from "@/components/shared/DamageReportForm";
import type { StaffOrder } from "@/types/models";

interface DamageEvidenceModalProps {
  order: StaffOrder;
  onClose: () => void;
}

// Modal para que el staff adjunte evidencia fotográfica a un pedido existente.
export function DamageEvidenceModal({ order, onClose }: DamageEvidenceModalProps) {
  const queryClient = useQueryClient();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6">
        <header className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-neutral-900">
              Adjuntar evidencia
            </h3>
            <p className="text-sm text-neutral-500">
              {order.room?.label ?? "Pedido"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="h-10 w-10 rounded-xl bg-neutral-100 text-xl text-neutral-600"
          >
            ✕
          </button>
        </header>

        <DamageReportForm
          hotelId={order.hotel_id}
          orderId={order.id}
          submitLabel="Adjuntar evidencia"
          onDone={() => {
            queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
            onClose();
          }}
        />
      </div>
    </div>
  );
}
