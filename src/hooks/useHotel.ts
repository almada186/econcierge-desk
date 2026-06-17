"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Hotel, Room } from "@/types/models";

export interface HotelWithRooms {
  hotel: Hotel;
  rooms: Room[];
}

// Carga el hotel (por id del QR) y sus habitaciones activas.
export function useHotel(hotelId: string) {
  return useQuery<HotelWithRooms>({
    queryKey: ["hotel", hotelId],
    enabled: Boolean(hotelId),
    queryFn: async () => {
      const supabase = createClient();
      const [hotelRes, roomsRes] = await Promise.all([
        supabase.from("hotels").select("*").eq("id", hotelId).single(),
        supabase
          .from("rooms")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("active", true)
          .order("label", { ascending: true }),
      ]);

      if (hotelRes.error) throw hotelRes.error;
      if (roomsRes.error) throw roomsRes.error;

      return {
        hotel: hotelRes.data as Hotel,
        rooms: (roomsRes.data ?? []) as Room[],
      };
    },
  });
}
