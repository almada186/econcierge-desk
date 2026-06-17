"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Department, OrderMetricRow } from "@/types/models";

export interface DepartmentMetric {
  departmentId: string;
  name: string;
  total: number;
  pending: number;
  avgAcceptSeconds: number | null;
  bottleneck: boolean; // aceptación media por encima del umbral T+3
}

export interface Metrics {
  totalOrders: number;
  pending: number;
  avgAcceptSeconds: number | null;
  avgCompleteSeconds: number | null;
  escalationRate: number; // 0..1
  byDepartment: DepartmentMetric[];
}

const ACCEPT_THRESHOLD_SECONDS = 180; // T+3 min

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// Agrega la vista v_order_metrics en los KPIs del hotel. Se mantiene en tiempo
// real invalidando ante cualquier cambio en orders.
export function useMetrics(hotelId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["metrics", hotelId];

  const query = useQuery<Metrics>({
    queryKey,
    enabled: Boolean(hotelId),
    queryFn: async () => {
      const supabase = createClient();
      const [metricsRes, deptsRes] = await Promise.all([
        supabase
          .from("v_order_metrics")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase
          .from("departments")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("active", true)
          .order("name"),
      ]);
      if (metricsRes.error) throw metricsRes.error;
      if (deptsRes.error) throw deptsRes.error;

      const rows = (metricsRes.data ?? []) as OrderMetricRow[];
      const departments = (deptsRes.data ?? []) as Department[];

      const isPending = (s: string) => s === "pendiente" || s === "escalado";
      const acceptVals = rows
        .map((r) => r.seconds_to_accept)
        .filter((v): v is number => v != null);
      const completeVals = rows
        .map((r) => r.seconds_to_complete)
        .filter((v): v is number => v != null);

      const byDepartment: DepartmentMetric[] = departments.map((d) => {
        const dr = rows.filter((r) => r.department_id === d.id);
        const accepts = dr
          .map((r) => r.seconds_to_accept)
          .filter((v): v is number => v != null);
        const avg = mean(accepts);
        return {
          departmentId: d.id,
          name: d.name,
          total: dr.length,
          pending: dr.filter((r) => isPending(r.status)).length,
          avgAcceptSeconds: avg,
          bottleneck: avg != null && avg > ACCEPT_THRESHOLD_SECONDS,
        };
      });

      return {
        totalOrders: rows.length,
        pending: rows.filter((r) => isPending(r.status)).length,
        avgAcceptSeconds: mean(acceptVals),
        avgCompleteSeconds: mean(completeVals),
        escalationRate:
          rows.length === 0
            ? 0
            : rows.filter((r) => r.was_escalated).length / rows.length,
        byDepartment,
      };
    },
  });

  useEffect(() => {
    if (!hotelId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`metrics:${hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `hotel_id=eq.${hotelId}`,
        },
        () => queryClient.invalidateQueries({ queryKey }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  return query;
}

export { ACCEPT_THRESHOLD_SECONDS };
