"use client";

import { useMutation } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderKind, PlaceOrderItem } from "@/types/models";

export interface PlaceOrderInput {
  hotelId: string;
  roomId: string;
  departmentId: string;
  items: PlaceOrderItem[];
  note?: string | null;
  kind?: OrderKind; // 'service' (por defecto) | 'damage_report'
}

// Crea la orden vía RPC transaccional place_order(...). Garantiza la sesión
// anónima por si el huésped llegó directo al catálogo sin pasar por el landing.
export function usePlaceOrder() {
  return useMutation<Order, Error, PlaceOrderInput>({
    mutationFn: async (input) => {
      const supabase = createClient();

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }

      const { data, error } = await supabase.rpc("place_order", {
        p_hotel_id: input.hotelId,
        p_room_id: input.roomId,
        p_department_id: input.departmentId,
        p_kind: input.kind ?? "service",
        p_note: input.note ?? null,
        p_items: input.items,
      });

      if (error) throw error;
      return data as Order;
    },
  });
}
