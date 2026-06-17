"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type {
  CatalogCategory,
  CatalogItem,
  Department,
} from "@/types/models";
import type { CatalogItemInput } from "@/hooks/useAdminCatalog";

interface Props {
  hotelId: string;
  categories: CatalogCategory[];
  departments: Department[];
  item?: CatalogItem | null;
  saving: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: CatalogItemInput, id?: string) => void;
}

const inputCls =
  "min-h-touch w-full rounded-xl border border-neutral-300 px-3 outline-none focus:border-neutral-900";

export function CatalogItemEditor({
  hotelId,
  categories,
  departments,
  item,
  saving,
  error,
  onClose,
  onSubmit,
}: Props) {
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [categoryId, setCategoryId] = useState(
    item?.category_id ?? categories[0]?.id ?? "",
  );
  const [departmentId, setDepartmentId] = useState(
    item?.department_id ?? departments[0]?.id ?? "",
  );
  const [tracksStock, setTracksStock] = useState(item?.tracks_stock ?? false);
  const [stock, setStock] = useState<string>(
    item?.stock != null ? String(item.stock) : "",
  );
  const [active, setActive] = useState(item?.active ?? true);

  function submit() {
    onSubmit(
      {
        hotel_id: hotelId,
        category_id: categoryId,
        department_id: departmentId,
        name: name.trim(),
        description: description.trim() || null,
        tracks_stock: tracksStock,
        stock: tracksStock ? Number(stock || 0) : null,
        active,
        sort_order: item?.sort_order ?? 0,
      },
      item?.id,
    );
  }

  const valid = name.trim() && categoryId && departmentId;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6">
        <h3 className="mb-4 text-lg font-bold text-neutral-900">
          {item ? "Editar servicio" : "Nuevo servicio"}
        </h3>

        <div className="space-y-3">
          <label className="block">
            <span className="text-sm font-medium text-neutral-600">Nombre</span>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-neutral-600">
              Descripción
            </span>
            <input
              className={inputCls}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-neutral-600">
              Categoría
            </span>
            <select
              className={inputCls}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-neutral-600">
              Departamento (ruteo)
            </span>
            <select
              className={inputCls}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-3 py-1">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={tracksStock}
              onChange={(e) => setTracksStock(e.target.checked)}
            />
            <span className="text-sm font-medium text-neutral-700">
              Controlar stock
            </span>
          </label>

          {tracksStock && (
            <label className="block">
              <span className="text-sm font-medium text-neutral-600">
                Stock
              </span>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </label>
          )}

          <label className="flex items-center gap-3 py-1">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <span className="text-sm font-medium text-neutral-700">
              Activo (visible para el huésped)
            </span>
          </label>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!valid} loading={saving}>
            Guardar
          </Button>
        </div>
      </div>
    </div>
  );
}
