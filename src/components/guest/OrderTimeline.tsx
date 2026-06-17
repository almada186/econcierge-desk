"use client";

import { cn } from "@/lib/utils/cn";
import type { Order } from "@/types/models";

interface Step {
  key: string;
  label: string;
  at: string | null;
  done: boolean;
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Línea de tiempo del pedido: Recibido → Aceptado → Completado.
export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === "cancelado") {
    return (
      <div className="rounded-2xl bg-neutral-100 p-5 text-center">
        <p className="text-lg font-semibold text-neutral-700">
          Pedido cancelado
        </p>
        <p className="mt-1 text-sm text-neutral-500">
          {formatTime(order.cancelled_at)}
        </p>
      </div>
    );
  }

  const steps: Step[] = [
    {
      key: "received",
      label: "Recibido",
      at: order.created_at,
      done: true,
    },
    {
      key: "accepted",
      label: "Aceptado por el equipo",
      at: order.accepted_at,
      done: order.accepted_at != null,
    },
    {
      key: "completed",
      label: "Completado",
      at: order.completed_at,
      done: order.completed_at != null,
    },
  ];

  return (
    <div className="space-y-1">
      {order.status === "escalado" && (
        <div className="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-700">
          Tu pedido está tardando un poco más de lo habitual. Lo hemos
          priorizado con el equipo.
        </div>
      )}

      <ol className="relative">
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          return (
            <li key={step.key} className="flex gap-4">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold",
                    step.done
                      ? "bg-green-500 text-white"
                      : "bg-neutral-200 text-neutral-400",
                  )}
                >
                  {step.done ? "✓" : i + 1}
                </span>
                {!isLast && (
                  <span
                    className={cn(
                      "my-1 w-0.5 flex-1",
                      step.done ? "bg-green-500" : "bg-neutral-200",
                    )}
                  />
                )}
              </div>
              <div className={cn("pb-6", isLast && "pb-0")}>
                <p
                  className={cn(
                    "text-base font-semibold",
                    step.done ? "text-neutral-900" : "text-neutral-400",
                  )}
                >
                  {step.label}
                </p>
                {step.at && step.done && (
                  <p className="text-sm text-neutral-500">
                    {formatTime(step.at)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
