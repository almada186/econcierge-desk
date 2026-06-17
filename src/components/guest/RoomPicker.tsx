"use client";

import { cn } from "@/lib/utils/cn";
import type { Room } from "@/types/models";

interface RoomPickerProps {
  rooms: Room[];
  selectedId: string | null;
  onSelect: (room: Room) => void;
}

// Selección de habitación con botones grandes (sin texto libre).
export function RoomPicker({ rooms, selectedId, onSelect }: RoomPickerProps) {
  if (rooms.length === 0) {
    return (
      <p className="px-1 py-8 text-center text-neutral-500">
        No hay habitaciones disponibles.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {rooms.map((room) => {
        const active = room.id === selectedId;
        return (
          <button
            key={room.id}
            onClick={() => onSelect(room)}
            aria-pressed={active}
            className={cn(
              "min-h-touch rounded-2xl border-2 px-4 text-lg font-semibold transition active:scale-[0.99]",
              active
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400",
            )}
          >
            {room.label}
          </button>
        );
      })}
    </div>
  );
}
