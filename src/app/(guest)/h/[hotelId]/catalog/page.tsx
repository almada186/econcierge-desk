"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCatalog } from "@/hooks/useCatalog";
import { useHotel } from "@/hooks/useHotel";
import { useCart } from "@/hooks/useCart";
import { usePlaceOrder } from "@/hooks/usePlaceOrder";
import { CategoryNav } from "@/components/guest/CategoryNav";
import { CatalogItemCard } from "@/components/guest/CatalogItemCard";
import { CartBar } from "@/components/guest/CartBar";
import { ListSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { Button } from "@/components/ui/Button";
import type { CatalogItem } from "@/types/models";

function CatalogInner() {
  const { hotelId } = useParams<{ hotelId: string }>();
  const roomId = useSearchParams().get("room");
  const router = useRouter();

  const catalog = useCatalog(hotelId);
  const hotel = useHotel(hotelId); // cacheado desde el landing (para el label de la habitación)
  const cart = useCart();
  const placeOrder = usePlaceOrder();

  const [pendingItem, setPendingItem] = useState<CatalogItem | null>(null);

  // Sin habitación no se puede pedir: volver a la selección.
  useEffect(() => {
    if (roomId === null) router.replace(`/h/${hotelId}`);
  }, [roomId, hotelId, router]);

  const roomLabel = hotel.data?.rooms.find((r) => r.id === roomId)?.label;
  const deptName = (id: string | null) =>
    id ? (catalog.data?.departmentById[id]?.name ?? null) : null;

  function handleAdd(item: CatalogItem) {
    if (cart.wouldConflict(item)) {
      setPendingItem(item); // pedir confirmación: cambia de departamento
      return;
    }
    cart.add(item);
  }

  async function submit() {
    if (!roomId || !cart.departmentId) return;
    const order = await placeOrder.mutateAsync({
      hotelId,
      roomId,
      departmentId: cart.departmentId,
      items: cart.toPlaceOrderItems(),
    });
    localStorage.setItem(`econcierge:lastOrder:${hotelId}`, order.id);
    router.push(`/h/${hotelId}/order/${order.id}`);
  }

  if (catalog.isError) {
    return (
      <ErrorState
        title="No se pudo cargar el catálogo"
        onRetry={() => catalog.refetch()}
      />
    );
  }

  return (
    <main className="px-4 pb-32 pt-6">
      <header className="mb-2 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">¿Qué necesitas?</h1>
          {roomLabel ? (
            <p className="text-sm text-neutral-500">{roomLabel}</p>
          ) : (
            <Skeleton className="mt-1 h-4 w-24" />
          )}
        </div>
        <button
          onClick={() => router.push(`/h/${hotelId}`)}
          className="text-sm font-medium text-neutral-500 underline"
        >
          Cambiar habitación
        </button>
      </header>

      <button
        onClick={() =>
          router.push(`/h/${hotelId}/damage-report?room=${roomId}`)
        }
        className="mb-4 flex w-full items-center justify-between rounded-2xl bg-neutral-100 px-4 py-3 text-left text-sm font-medium text-neutral-700 active:bg-neutral-200"
      >
        <span>🛠️ ¿Algo está roto? Reportar un daño</span>
        <span aria-hidden>→</span>
      </button>

      {catalog.isLoading ? (
        <div className="mt-6">
          <ListSkeleton rows={6} />
        </div>
      ) : catalog.data && catalog.data.categories.length > 0 ? (
        <>
          <CategoryNav categories={catalog.data.categories} />
          <div className="mt-4 space-y-8">
            {catalog.data.categories.map((cat) => (
              <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-16">
                <h2 className="mb-3 text-lg font-bold text-neutral-900">
                  {cat.name}
                </h2>
                <div className="space-y-3">
                  {cat.items.map((item) => (
                    <CatalogItemCard
                      key={item.id}
                      item={item}
                      qty={cart.qtyOf(item.id)}
                      onAdd={() => handleAdd(item)}
                      onDec={() => cart.dec(item.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
        <p className="py-16 text-center text-neutral-500">
          No hay servicios disponibles ahora mismo.
        </p>
      )}

      {placeOrder.isError && (
        <p className="fixed inset-x-0 bottom-24 z-40 mx-auto max-w-md px-4 text-center text-sm font-medium text-red-600">
          No se pudo enviar el pedido. Inténtalo de nuevo.
        </p>
      )}

      <CartBar
        totalQty={cart.totalQty}
        departmentName={deptName(cart.departmentId)}
        submitting={placeOrder.isPending}
        onSubmit={submit}
      />

      {/* Confirmación: cambiar el pedido a otro departamento */}
      {pendingItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6">
            <h3 className="text-lg font-bold text-neutral-900">
              Empezar un pedido nuevo
            </h3>
            <p className="mt-2 text-sm text-neutral-600">
              Tu pedido actual es para{" "}
              <strong>{deptName(cart.departmentId)}</strong>. Para añadir{" "}
              <strong>{pendingItem.name}</strong> se creará un pedido nuevo para{" "}
              <strong>{deptName(pendingItem.department_id)}</strong> (se vaciará
              el actual).
            </p>
            <div className="mt-5 flex gap-3">
              <Button
                variant="secondary"
                onClick={() => setPendingItem(null)}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  cart.replace(pendingItem);
                  setPendingItem(null);
                }}
              >
                Empezar nuevo
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="px-4 pt-6">
          <ListSkeleton rows={6} />
        </div>
      }
    >
      <CatalogInner />
    </Suspense>
  );
}
