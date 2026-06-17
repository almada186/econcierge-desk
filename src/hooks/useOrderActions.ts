"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Order } from "@/types/models";

// Acciones operativas vía RPC transaccional. El operario sale de auth.uid()
// dentro de la función (SECURITY DEFINER), por eso sólo se pasa el id de la orden.
// accept_order: pendiente|escalado -> aceptado (detiene el escalado T+N).
// complete_order: aceptado -> completado (descuenta stock atómicamente).
export function useOrderActions() {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["staff-orders"] });

  const accept = useMutation<Order, Error, string>({
    mutationFn: async (orderId) => {
      const { data, error } = await createClient().rpc("accept_order", {
        p_order_id: orderId,
      });
      if (error) throw error;
      return data as Order;
    },
    onSuccess: invalidate,
  });

  const complete = useMutation<Order, Error, string>({
    mutationFn: async (orderId) => {
      const { data, error } = await createClient().rpc("complete_order", {
        p_order_id: orderId,
      });
      if (error) throw error;
      return data as Order;
    },
    onSuccess: invalidate,
  });

  return { accept, complete };
}
