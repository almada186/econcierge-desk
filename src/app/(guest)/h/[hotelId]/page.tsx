"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useHotel } from "@/hooks/useHotel";
import { RoomPicker } from "@/components/guest/RoomPicker";
import { ListSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import type { Room } from "@/types/models";

export default function HotelLandingPage() {
  const { hotelId } = useParams<{ hotelId: string }>();
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useHotel(hotelId);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Pre-selecciona la última habitación usada en este dispositivo.
  useEffect(() => {
    const saved = localStorage.getItem(`econcierge:room:${hotelId}`);
    if (saved) setSelectedId(saved);
  }, [hotelId]);

  function choose(room: Room) {
    setSelectedId(room.id);
    localStorage.setItem(`econcierge:room:${hotelId}`, room.id);
    router.push(`/h/${hotelId}/catalog?room=${room.id}`);
  }

  if (isError) {
    return (
      <ErrorState
        title="Hotel no disponible"
        message="No pudimos cargar la información del hotel."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <main className="px-4 pb-10 pt-8">
      <header className="mb-6">
        {isLoading ? (
          <Skeleton className="h-7 w-2/3" />
        ) : (
          <h1 className="text-2xl font-bold text-neutral-900">
            {data?.hotel.name}
          </h1>
        )}
        <p className="mt-1 text-neutral-500">
          Selecciona tu habitación para empezar.
        </p>
      </header>

      {isLoading ? (
        <ListSkeleton rows={6} />
      ) : (
        <RoomPicker
          rooms={data?.rooms ?? []}
          selectedId={selectedId}
          onSelect={choose}
        />
      )}
    </main>
  );
}
