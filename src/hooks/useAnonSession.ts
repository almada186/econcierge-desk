"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Garantiza una sesión anónima de Supabase para el huésped (sin login formal).
// place_order requiere auth.uid(); esta sesión se persiste en localStorage.
export function useAnonSession() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const supabase = createClient();
    let active = true;

    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          const { error } = await supabase.auth.signInAnonymously();
          if (error) throw error;
        }
        if (active) setReady(true);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "auth error");
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return { ready, error };
}
