import { cn } from "@/lib/utils/cn";
import { STATUS_LABEL } from "@/config/roles";
import type { OrderStatus } from "@/types/models";

const styles: Record<OrderStatus, string> = {
  pendiente: "bg-amber-100 text-amber-800",
  aceptado: "bg-blue-100 text-blue-800",
  completado: "bg-green-100 text-green-800",
  escalado: "bg-red-100 text-red-800",
  cancelado: "bg-neutral-200 text-neutral-600",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold",
        styles[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
