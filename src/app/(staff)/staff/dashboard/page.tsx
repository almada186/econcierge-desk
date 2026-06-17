"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useStaffSession } from "@/hooks/useStaffSession";
import { useStaffOrders } from "@/hooks/useStaffOrders";
import { useOrderActions } from "@/hooks/useOrderActions";
import { useAlertSound } from "@/hooks/useAlertSound";
import { StaffHeader } from "@/components/staff/StaffHeader";
import { StaffOrderCard } from "@/components/staff/StaffOrderCard";
import { DamageEvidenceModal } from "@/components/staff/DamageEvidenceModal";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { cn } from "@/lib/utils/cn";
import type { StaffOrder } from "@/types/models";

type Tab = "pendientes" | "curso";

export default function StaffDashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useStaffSession();
  const ctx = session.data ?? null;

  const sound = useAlertSound();
  const [flash, setFlash] = useState(false);
  const [tab, setTab] = useState<Tab>("pendientes");
  const [evidenceOrder, setEvidenceOrder] = useState<StaffOrder | null>(null);

  // Nueva tarea: alerta sonora + visual, y enfocar la pestaña de pendientes.
  const onNewPending = useCallback(() => {
    sound.play();
    setFlash(true);
    setTab("pendientes");
  }, [sound]);

  const orders = useStaffOrders(ctx, onNewPending);
  const { accept, complete } = useOrderActions();

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 4000);
    return () => clearTimeout(t);
  }, [flash]);

  const data = orders.data ?? [];
  const pendientes = useMemo(
    () => data.filter((o) => o.status === "pendiente" || o.status === "escalado"),
    [data],
  );
  const enCurso = useMemo(
    () => data.filter((o) => o.status === "aceptado"),
    [data],
  );

  const cardBusy = (id: string) =>
    (accept.isPending && accept.variables === id) ||
    (complete.isPending && complete.variables === id);
  const cardError = (id: string) => {
    if (accept.isError && accept.variables === id) return accept.error.message;
    if (complete.isError && complete.variables === id)
      return complete.error.message;
    return null;
  };

  async function signOut() {
    await createClient().auth.signOut();
    queryClient.clear();
    router.replace("/staff/login");
  }

  // Sesión cargando o redirigiendo a login.
  if (session.isLoading || !ctx) {
    return (
      <div className="px-4 pt-6">
        <ListSkeleton rows={4} />
      </div>
    );
  }

  const list = tab === "pendientes" ? pendientes : enCurso;

  return (
    <div className="min-h-screen pb-10">
      <StaffHeader
        staffName={ctx.profile.full_name}
        departments={ctx.departments}
        allDepartments={ctx.allDepartments}
        soundEnabled={sound.enabled}
        onToggleSound={() => (sound.enabled ? sound.disable() : sound.enable())}
        onSignOut={signOut}
      />

      {flash && (
        <div className="animate-pulse bg-blue-600 px-4 py-2 text-center font-semibold text-white">
          Nuevo pedido recibido
        </div>
      )}

      {!sound.enabled && (
        <button
          onClick={sound.enable}
          className="w-full bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-800"
        >
          🔔 Toca para activar las alertas de sonido
        </button>
      )}

      {/* Pestañas de estado */}
      <div className="flex gap-2 px-4 pt-4">
        <TabButton
          active={tab === "pendientes"}
          onClick={() => setTab("pendientes")}
          label="Pendientes"
          count={pendientes.length}
          highlight={pendientes.some((o) => o.status === "escalado")}
        />
        <TabButton
          active={tab === "curso"}
          onClick={() => setTab("curso")}
          label="En curso"
          count={enCurso.length}
        />
      </div>

      <main className="px-4 pt-4">
        {orders.isLoading ? (
          <ListSkeleton rows={4} />
        ) : orders.isError ? (
          <ErrorState
            title="No se pudieron cargar las tareas"
            onRetry={() => orders.refetch()}
          />
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-neutral-400">
            {tab === "pendientes"
              ? "No hay tareas pendientes."
              : "No hay tareas en curso."}
          </p>
        ) : (
          <div className="space-y-3">
            {list.map((order) => (
              <StaffOrderCard
                key={order.id}
                order={order}
                busy={cardBusy(order.id)}
                errorMessage={cardError(order.id)}
                onAccept={() => accept.mutate(order.id)}
                onComplete={() => complete.mutate(order.id)}
                onAttachEvidence={() => setEvidenceOrder(order)}
              />
            ))}
          </div>
        )}
      </main>

      {evidenceOrder && (
        <DamageEvidenceModal
          order={evidenceOrder}
          onClose={() => setEvidenceOrder(null)}
        />
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
  highlight = false,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-semibold transition",
        active
          ? "bg-neutral-900 text-white"
          : "bg-white text-neutral-600 ring-1 ring-neutral-200",
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-sm",
          highlight
            ? "bg-red-500 text-white"
            : active
              ? "bg-white/20 text-white"
              : "bg-neutral-100 text-neutral-600",
        )}
      >
        {count}
      </span>
    </button>
  );
}
