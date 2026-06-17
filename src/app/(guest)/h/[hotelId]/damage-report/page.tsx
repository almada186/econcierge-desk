"use client";

import { Suspense, useEffect, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCatalog } from "@/hooks/useCatalog";
import { usePlaceOrder } from "@/hooks/usePlaceOrder";
import { DamageReportForm } from "@/components/shared/DamageReportForm";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";

function DamageReportInner() {
  const { hotelId } = useParams<{ hotelId: string }>();
  const roomId = useSearchParams().get("room");
  const router = useRouter();
  const catalog = useCatalog(hotelId);
  const placeOrder = usePlaceOrder();
  const orderIdRef = useRef<string | null>(null);

  // El reporte necesita una habitación (igual que el catálogo).
  useEffect(() => {
    if (roomId === null) router.replace(`/h/${hotelId}`);
  }, [roomId, hotelId, router]);

  // Destino del reporte: departamento "Service" (asistencia técnica); si no
  // existe, el primero disponible.
  const departments = catalog.data?.departments ?? [];
  const serviceDept =
    departments.find((d) => d.name === "Service") ?? departments[0];

  // Crea el pedido (kind=damage_report) una sola vez; se reutiliza en reintentos.
  async function resolveOrderId(): Promise<string> {
    if (orderIdRef.current) return orderIdRef.current;
    if (!roomId || !serviceDept) {
      throw new Error("No se puede crear el reporte en este momento.");
    }
    const order = await placeOrder.mutateAsync({
      hotelId,
      roomId,
      departmentId: serviceDept.id,
      items: [],
      kind: "damage_report",
    });
    orderIdRef.current = order.id;
    return order.id;
  }

  if (catalog.isError) {
    return <ErrorState onRetry={() => catalog.refetch()} />;
  }

  return (
    <main className="px-4 pb-10 pt-8">
      <header className="mb-6">
        <button
          onClick={() => router.back()}
          className="mb-3 text-sm font-medium text-neutral-500 underline"
        >
          ← Volver
        </button>
        <h1 className="text-2xl font-bold text-neutral-900">Reportar un daño</h1>
        <p className="mt-1 text-neutral-500">
          Haz una foto del problema y la enviaremos al equipo.
        </p>
      </header>

      {catalog.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <DamageReportForm
          hotelId={hotelId}
          resolveOrderId={resolveOrderId}
          submitLabel="Enviar reporte"
          onDone={(oid) => router.push(`/h/${hotelId}/order/${oid}`)}
        />
      )}
    </main>
  );
}

export default function DamageReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4">
          <Skeleton className="h-56 w-full" />
        </div>
      }
    >
      <DamageReportInner />
    </Suspense>
  );
}
