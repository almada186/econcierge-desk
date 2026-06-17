"use client";

import { cn } from "@/lib/utils/cn";
import type { CatalogItem } from "@/types/models";

interface CatalogItemCardProps {
  item: CatalogItem;
  qty: number;
  onAdd: () => void;
  onDec: () => void;
}

// Tarjeta de ítem con stepper. Sin inputs de texto: solo +/- (ruido cero).
export function CatalogItemCard({
  item,
  qty,
  onAdd,
  onDec,
}: CatalogItemCardProps) {
  const soldOut = item.tracks_stock && (item.stock ?? 0) <= 0;
  const atMax =
    item.tracks_stock && item.stock != null && qty >= item.stock;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4",
        soldOut && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-neutral-900">
          {item.name}
        </p>
        {item.description && (
          <p className="mt-0.5 line-clamp-2 text-sm text-neutral-500">
            {item.description}
          </p>
        )}
        {item.tracks_stock && (
          <p className="mt-1 text-xs font-medium text-neutral-400">
            {soldOut ? "Agotado" : `${item.stock} disponibles`}
          </p>
        )}
      </div>

      {qty === 0 ? (
        <button
          onClick={onAdd}
          disabled={soldOut}
          aria-label={`Añadir ${item.name}`}
          className="min-h-touch shrink-0 rounded-xl bg-neutral-900 px-5 font-semibold text-white disabled:bg-neutral-300"
        >
          Añadir
        </button>
      ) : (
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onDec}
            aria-label={`Quitar uno de ${item.name}`}
            className="h-12 w-12 rounded-xl bg-neutral-100 text-2xl font-bold text-neutral-900 active:bg-neutral-200"
          >
            −
          </button>
          <span
            className="w-8 text-center text-lg font-bold tabular-nums"
            aria-live="polite"
          >
            {qty}
          </span>
          <button
            onClick={onAdd}
            disabled={atMax}
            aria-label={`Añadir uno más de ${item.name}`}
            className="h-12 w-12 rounded-xl bg-neutral-900 text-2xl font-bold text-white disabled:bg-neutral-300"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
