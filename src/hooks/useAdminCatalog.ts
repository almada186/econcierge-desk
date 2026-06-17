"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type {
  CatalogCategory,
  CatalogItem,
  Department,
} from "@/types/models";

export interface AdminCatalogData {
  categories: CatalogCategory[];
  items: CatalogItem[];
  departments: Department[];
}

// Campos editables de un ítem (create/update). hotel_id se fija en la página.
export interface CatalogItemInput {
  hotel_id: string;
  category_id: string;
  department_id: string;
  name: string;
  description: string | null;
  tracks_stock: boolean;
  stock: number | null;
  active: boolean;
  sort_order: number;
}

// Lista (activos + inactivos) y mutaciones CRUD del catálogo. Las escrituras se
// gobiernan por las políticas RLS de admin (is_admin() + hotel del admin).
export function useAdminCatalog(hotelId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["admin-catalog", hotelId];
  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const list = useQuery<AdminCatalogData>({
    queryKey,
    enabled: Boolean(hotelId),
    queryFn: async () => {
      const supabase = createClient();
      const [cats, items, depts] = await Promise.all([
        supabase
          .from("catalog_categories")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("sort_order"),
        supabase
          .from("catalog_items")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("sort_order"),
        supabase
          .from("departments")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("name"),
      ]);
      if (cats.error) throw cats.error;
      if (items.error) throw items.error;
      if (depts.error) throw depts.error;
      return {
        categories: (cats.data ?? []) as CatalogCategory[],
        items: (items.data ?? []) as CatalogItem[],
        departments: (depts.data ?? []) as Department[],
      };
    },
  });

  const createItem = useMutation<void, Error, CatalogItemInput>({
    mutationFn: async (input) => {
      const { error } = await createClient().from("catalog_items").insert(input);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const updateItem = useMutation<
    void,
    Error,
    { id: string; patch: Partial<CatalogItemInput> }
  >({
    mutationFn: async ({ id, patch }) => {
      const { error } = await createClient()
        .from("catalog_items")
        .update(patch)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { list, createItem, updateItem };
}
