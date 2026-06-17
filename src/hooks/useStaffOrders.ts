"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { StaffOrder } from "@/types/models";
import type { StaffContext } from "./useStaffSession";

// Estados que el operario gestiona en el inbox (los finales no se muestran).
const ACTIVE_STATUSES = ["pendiente", "escalado", "aceptado"] as const;

const SELECT =
  "*, room:rooms(label), items:order_items(qty, unit_label, catalog_item:catalog_items(name)), evidence:damage_reports(count)";

// Inbox de órdenes del staff: carga inicial filtrada por hotel + departamento(s)
// del operario, y suscripción Realtime para mantenerlo en vivo. Al entrar una
// nueva orden 'pendiente' relevante, dispara onNewPending (alerta sonora/visual).
export function useStaffOrders(
  ctx: StaffContext | null,
  onNewPending: () => void,
) {
  const queryClient = useQueryClient();
  const queryKey = ["staff-orders", ctx?.hotelId, ctx?.departmentIds.join(",")];

  // Ref para no re-suscribir cada render por cambiar la identidad del callback.
  const onNewPendingRef = useRef(onNewPending);
  onNewPendingRef.current = onNewPending;

  const query = useQuery<StaffOrder[]>({
    queryKey,
    enabled: !!ctx,
    queryFn: async () => {
      const supabase = createClient();
      let q = supabase
        .from("orders")
        .select(SELECT)
        .eq("hotel_id", ctx!.hotelId)
        .in("status", ACTIVE_STATUSES as unknown as string[])
        .order("created_at", { ascending: true });

      if (!ctx!.allDepartments) {
        // Guard: si no hay departamentos, no devolver nada.
        const ids = ctx!.departmentIds.length
          ? ctx!.departmentIds
          : ["00000000-0000-0000-0000-000000000000"];
        q = q.in("department_id", ids);
      }

      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as StaffOrder[];
    },
  });

  useEffect(() => {
    if (!ctx) return;
    const supabase = createClient();
    const isRelevant = (deptId: string | undefined) =>
      !!deptId &&
      (ctx.allDepartments || ctx.departmentIds.includes(deptId));

    const channel = supabase
      .channel(`staff-orders:${ctx.hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `hotel_id=eq.${ctx.hotelId}`,
        },
        (payload) => {
          const rec = (payload.new ?? payload.old) as
            | { department_id?: string; status?: string }
            | undefined;
          if (!isRelevant(rec?.department_id)) return;

          if (
            payload.eventType === "INSERT" &&
            (payload.new as { status?: string })?.status === "pendiente"
          ) {
            onNewPendingRef.current();
          }
          queryClient.invalidateQueries({ queryKey });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx?.hotelId, ctx?.departmentIds.join(",")]);

  return query;
}
