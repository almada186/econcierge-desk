"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Order } from "@/types/models";

// Carga inicial de la orden + suscripción Realtime a sus cambios de estado.
// El payload de UPDATE actualiza directamente la caché de React Query.
export function useOrder(orderId: string) {
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);

  const query = useQuery<Order>({
    queryKey: ["order", orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (error) throw error;
      return data as Order;
    },
  });

  useEffect(() => {
    if (!orderId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`order:${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          queryClient.setQueryData<Order>(
            ["order", orderId],
            payload.new as Order,
          );
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, queryClient]);

  return { ...query, live };
}
