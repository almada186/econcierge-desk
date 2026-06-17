"use client";

import { useState } from "react";
import { useAdminSession } from "@/hooks/useAdminSession";
import {
  useAdminCatalog,
  type CatalogItemInput,
} from "@/hooks/useAdminCatalog";
import { CatalogTable } from "@/components/admin/CatalogTable";
import { CatalogItemEditor } from "@/components/admin/CatalogItemEditor";
import { Button } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import type { CatalogItem } from "@/types/models";

export default function AdminCatalogPage() {
  const session = useAdminSession();
  const hotelId = session.data?.hotelId;
  const { list, createItem, updateItem } = useAdminCatalog(hotelId);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  async function handleSubmit(input: CatalogItemInput, id?: string) {
    try {
      if (id) await updateItem.mutateAsync({ id, patch: input });
      else await createItem.mutateAsync(input);
      setEditorOpen(false);
    } catch {
      /* el error se muestra en el editor */
    }
  }

  const updatingId =
    updateItem.isPending && updateItem.variables
      ? updateItem.variables.id
      : null;
  const saving = editing ? updateItem.isPending : createItem.isPending;
  const editorError =
    (editing ? updateItem.error : createItem.error)?.message ?? null;

  return (
    <main className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-neutral-900">Catálogo</h2>
        <button
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
          disabled={!list.data || list.data.categories.length === 0}
          className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white disabled:bg-neutral-300"
        >
          + Nuevo
        </button>
      </div>

      {list.isError ? (
        <ErrorState
          title="No se pudo cargar el catálogo"
          onRetry={() => list.refetch()}
        />
      ) : list.isLoading || !list.data ? (
        <ListSkeleton rows={5} />
      ) : list.data.categories.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-400">
          No hay categorías. Crea una categoría primero (vía seed o BD).
        </p>
      ) : (
        <CatalogTable
          data={list.data}
          updatingId={updatingId}
          onEdit={(item) => {
            setEditing(item);
            setEditorOpen(true);
          }}
          onPatch={(id, patch) => updateItem.mutate({ id, patch })}
        />
      )}

      {editorOpen && list.data && (
        <CatalogItemEditor
          hotelId={hotelId!}
          categories={list.data.categories}
          departments={list.data.departments}
          item={editing}
          saving={saving}
          error={editorError}
          onClose={() => setEditorOpen(false)}
          onSubmit={handleSubmit}
        />
      )}
    </main>
  );
}
