"use client";

import { Button } from "@/components/ui/Button";

interface CartBarProps {
  totalQty: number;
  departmentName: string | null;
  submitting: boolean;
  onSubmit: () => void;
}

// Barra fija inferior con el resumen del pedido y el envío.
export function CartBar({
  totalQty,
  departmentName,
  submitting,
  onSubmit,
}: CartBarProps) {
  if (totalQty === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-md border-t border-neutral-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        {departmentName && (
          <p className="mb-2 text-center text-xs font-medium text-neutral-400">
            Pedido para {departmentName}
          </p>
        )}
        <Button onClick={onSubmit} loading={submitting}>
          Enviar pedido · {totalQty}{" "}
          {totalQty === 1 ? "artículo" : "artículos"}
        </Button>
      </div>
    </div>
  );
}
