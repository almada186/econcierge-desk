"use client";

import { useAdminSession } from "@/hooks/useAdminSession";
import { useMetrics, ACCEPT_THRESHOLD_SECONDS } from "@/hooks/useMetrics";
import { KpiCard } from "@/components/admin/KpiCard";
import { DepartmentVolume } from "@/components/admin/DepartmentVolume";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";

function fmtSeconds(s: number | null): string {
  if (s == null) return "—";
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export default function AdminDashboardPage() {
  const session = useAdminSession();
  const metrics = useMetrics(session.data?.hotelId);

  if (metrics.isError) {
    return (
      <ErrorState
        title="No se pudieron cargar las métricas"
        onRetry={() => metrics.refetch()}
      />
    );
  }

  if (metrics.isLoading || !metrics.data) {
    return (
      <div className="p-4">
        <ListSkeleton rows={4} />
      </div>
    );
  }

  const m = metrics.data;
  const slowAccept =
    m.avgAcceptSeconds != null && m.avgAcceptSeconds > ACCEPT_THRESHOLD_SECONDS;

  return (
    <main className="space-y-6 p-4">
      <section className="grid grid-cols-2 gap-3">
        <KpiCard
          label="Pendientes"
          value={String(m.pending)}
          tone={m.pending > 0 ? "warn" : "good"}
          hint="sin aceptar / en cola"
        />
        <KpiCard
          label="Aceptación media"
          value={fmtSeconds(m.avgAcceptSeconds)}
          tone={slowAccept ? "danger" : "good"}
          hint={`umbral T+${ACCEPT_THRESHOLD_SECONDS / 60} min`}
        />
        <KpiCard
          label="Escalados"
          value={`${Math.round(m.escalationRate * 100)}%`}
          tone={m.escalationRate > 0.1 ? "danger" : "default"}
          hint="del total de pedidos"
        />
        <KpiCard
          label="Pedidos totales"
          value={String(m.totalOrders)}
          hint="histórico del hotel"
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-neutral-900">
          Volumen por departamento
        </h2>
        <DepartmentVolume data={m.byDepartment} />
      </section>

      <p className="text-center text-xs text-neutral-400">
        Actualización en tiempo real
      </p>
    </main>
  );
}
