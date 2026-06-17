"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Department, StaffProfile, StaffRole } from "@/types/models";

export interface StaffContext {
  userId: string;
  profile: StaffProfile;
  hotelId: string;
  // Acceso a todos los departamentos del hotel (admin/supervisor o rol sin depto).
  allDepartments: boolean;
  departmentIds: string[]; // departamentos específicos del operario
  departments: Department[]; // objetos accesibles (para mostrar nombres)
}

// Resuelve la identidad del staff: profile (hotel_id) + staff_roles (departamentos).
// Si la sesión no corresponde a un staff (p.ej. sesión anónima de huésped o sin
// login), redirige a /staff/login.
export function useStaffSession() {
  const router = useRouter();

  const query = useQuery<StaffContext | null>({
    queryKey: ["staff-session"],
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
      if (!profile) return null; // autenticado pero no es staff

      const [{ data: roles }, { data: depts }] = await Promise.all([
        supabase.from("staff_roles").select("*").eq("profile_id", user.id),
        supabase
          .from("departments")
          .select("*")
          .eq("hotel_id", (profile as StaffProfile).hotel_id)
          .eq("active", true)
          .order("name"),
      ]);

      const roleRows = (roles ?? []) as StaffRole[];
      const allDepartments = roleRows.some(
        (r) =>
          r.department_id === null ||
          r.role === "admin" ||
          r.role === "supervisor",
      );
      const departmentIds = Array.from(
        new Set(
          roleRows
            .map((r) => r.department_id)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      const allDepts = (depts ?? []) as Department[];
      const departments = allDepartments
        ? allDepts
        : allDepts.filter((d) => departmentIds.includes(d.id));

      return {
        userId: user.id,
        profile: profile as StaffProfile,
        hotelId: (profile as StaffProfile).hotel_id,
        allDepartments,
        departmentIds,
        departments,
      };
    },
  });

  useEffect(() => {
    if (query.isSuccess && query.data === null) {
      router.replace("/staff/login");
    }
  }, [query.isSuccess, query.data, router]);

  return query;
}
