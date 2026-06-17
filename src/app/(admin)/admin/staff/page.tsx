"use client";

import { useAdminSession } from "@/hooks/useAdminSession";
import { useAdminStaff } from "@/hooks/useAdminStaff";
import { StaffForm } from "@/components/admin/StaffForm";
import { StaffList } from "@/components/admin/StaffList";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";

export default function AdminStaffPage() {
  const session = useAdminSession();
  const hotelId = session.data?.hotelId;
  const departments = session.data?.departments ?? [];
  const { list, createStaff } = useAdminStaff(hotelId);

  return (
    <main className="space-y-5 p-4">
      <StaffForm
        // remonta (limpia el formulario) cuando se añade un miembro
        key={list.data?.length ?? 0}
        departments={departments}
        saving={createStaff.isPending}
        error={createStaff.error?.message ?? null}
        onSubmit={(input) => createStaff.mutate(input)}
      />

      <section>
        <h2 className="mb-3 text-lg font-bold text-neutral-900">
          Personal del hotel
        </h2>
        {list.isError ? (
          <ErrorState
            title="No se pudo cargar el personal"
            onRetry={() => list.refetch()}
          />
        ) : list.isLoading || !list.data ? (
          <ListSkeleton rows={3} />
        ) : (
          <StaffList members={list.data} departments={departments} />
        )}
      </section>
    </main>
  );
}
