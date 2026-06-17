"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type {
  CatalogCategory,
  CatalogItem,
  CategoryWithItems,
  Department,
} from "@/types/models";

export interface CatalogData {
  departments: Department[];
  categories: CategoryWithItems[];
  departmentById: Record<string, Department>;
}

// Carga categorías e ítems ACTIVOS del hotel y los estructura por categoría.
// La RLS sólo expone catálogo activo a la sesión anónima.
export function useCatalog(hotelId: string) {
  return useQuery<CatalogData>({
    queryKey: ["catalog", hotelId],
    enabled: Boolean(hotelId),
    queryFn: async () => {
      const supabase = createClient();
      const [catsRes, itemsRes, deptsRes] = await Promise.all([
        supabase
          .from("catalog_categories")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("active", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("catalog_items")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("active", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("departments")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("active", true),
      ]);

      if (catsRes.error) throw catsRes.error;
      if (itemsRes.error) throw itemsRes.error;
      if (deptsRes.error) throw deptsRes.error;

      const categories = (catsRes.data ?? []) as CatalogCategory[];
      const items = (itemsRes.data ?? []) as CatalogItem[];
      const departments = (deptsRes.data ?? []) as Department[];

      const departmentById = Object.fromEntries(
        departments.map((d) => [d.id, d]),
      ) as Record<string, Department>;

      const grouped: CategoryWithItems[] = categories
        .map((c) => ({
          ...c,
          items: items.filter((i) => i.category_id === c.id),
        }))
        .filter((c) => c.items.length > 0);

      return { departments, categories: grouped, departmentById };
    },
  });
}
