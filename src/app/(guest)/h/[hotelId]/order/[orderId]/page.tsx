"use client";

import { useParams, useRouter } from "next/navigation";
import { useOrder } from "@/hooks/useOrder";
import { OrderTimeline } from "@/components/guest/OrderTimeline";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { Button } from "@/components/ui/Button";

export default function OrderTrackingPage() {
  const { hotelId, orderId } = useParams<{
    hotelId: string;
    orderId: string;
  }>();
  const router = useRouter();
  const { data: order, isLoading, isError, refetch, live } = useOrder(orderId);

  if (isError) {
    return (
      <ErrorState
        title="No se pudo cargar el pedido"
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <main className="flex min-h-screen flex-col px-4 pb-10 pt-8">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">Tu pedido</h1>
          <p className="flex items-center gap-2 text-sm text-neutral-400">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                live ? "bg-green-500" : "bg-neutral-300"
              }`}
              aria-hidden
            />
            {live ? "En vivo" : "Conectando…"}
          </p>
        </div>
        {isLoading ? (
          <Skeleton className="h-8 w-24 rounded-full" />
        ) : (
          order && <StatusBadge status={order.status} />
        )}
      </header>

      <div className="flex-1">
        {isLoading || !order ? (
          <div className="space-y-6">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <OrderTimeline order={order} />
        )}
      </div>

      <div className="pt-6">
        <Button
          variant="secondary"
          onClick={() => router.push(`/h/${hotelId}`)}
        >
          Hacer otro pedido
        </Button>
      </div>
    </main>
  );
}
