"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Department, StaffProfile, StaffRole } from "@/types/models";

export interface AdminContext {
  userId: string;
  profile: StaffProfile;
  hotelId: string;
  departments: Department[];
}

// Identidad del admin. Si la sesión no tiene rol 'admin', redirige a /admin/login.
// (El middleware ya bloquea el acceso; esto es el guard de UX en el cliente.)
export function useAdminSession() {
  const router = useRouter();

  const query = useQuery<AdminContext | null>({
    queryKey: ["admin-session"],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (!profile) return null;

      const { data: roles } = await supabase
        .from("staff_roles")
        .select("*")
        .eq("profile_id", user.id);
      const isAdmin = ((roles ?? []) as StaffRole[]).some(
        (r) => r.role === "admin",
      );
      if (!isAdmin) return null;

      const { data: depts } = await supabase
        .from("departments")
        .select("*")
        .eq("hotel_id", (profile as StaffProfile).hotel_id)
        .eq("active", true)
        .order("name");

      return {
        userId: user.id,
        profile: profile as StaffProfile,
        hotelId: (profile as StaffProfile).hotel_id,
        departments: (depts ?? []) as Department[],
      };
    },
  });

  useEffect(() => {
    if (query.isSuccess && query.data === null) {
      router.replace("/admin/login");
    }
  }, [query.isSuccess, query.data, router]);

  return query;
}
