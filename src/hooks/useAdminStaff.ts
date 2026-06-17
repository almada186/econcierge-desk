"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { AppRole, StaffProfile, StaffRole } from "@/types/models";

export interface StaffMember {
  profile: StaffProfile;
  roles: StaffRole[];
}

export interface NewStaffInput {
  email: string;
  password: string;
  full_name: string;
  department_id: string | null;
  role: AppRole;
}

// Lista el staff del hotel (RLS admin) y crea altas a través de la ruta de
// servidor (service_role) que valida que el llamante sea admin.
export function useAdminStaff(hotelId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["admin-staff", hotelId];

  const list = useQuery<StaffMember[]>({
    queryKey,
    enabled: Boolean(hotelId),
    queryFn: async () => {
      const supabase = createClient();
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("hotel_id", hotelId)
        .order("created_at");
      if (error) throw error;

      const ids = (profiles ?? []).map((p: StaffProfile) => p.id);
      const { data: roles } = ids.length
        ? await supabase.from("staff_roles").select("*").in("profile_id", ids)
        : { data: [] as StaffRole[] };

      return (profiles ?? []).map((p: StaffProfile) => ({
        profile: p,
        roles: ((roles ?? []) as StaffRole[]).filter(
          (r) => r.profile_id === p.id,
        ),
      }));
    },
  });

  const createStaff = useMutation<void, Error, NewStaffInput>({
    mutationFn: async (input) => {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "No se pudo crear el usuario.");
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return { list, createStaff };
}
