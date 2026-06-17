"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

// Defaults pensados para redes locales con micro-cortes:
// reintentos con backoff y refetch automático al reconectar.
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 3,
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
            staleTime: 30_000,
            refetchOnReconnect: true,
            refetchOnWindowFocus: false,
          },
          mutations: { retry: 1 },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
