"use client";

import { useAnonSession } from "@/hooks/useAnonSession";
import { useOnline } from "@/hooks/useOnline";

// Shell de la PWA del huésped: contenedor mobile-first centrado.
// Establece la sesión anónima en segundo plano (no bloquea el render del catálogo)
// y muestra un aviso discreto si se pierde la conexión.
export default function GuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useAnonSession(); // fire-and-forget: deja lista la sesión para place_order
  const online = useOnline();

  return (
    <div className="mx-auto min-h-screen w-full max-w-md bg-white shadow-sm">
      {!online && (
        <div
          role="status"
          className="sticky top-0 z-50 bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-white"
        >
          Sin conexión — reintentando…
        </div>
      )}
      {children}
    </div>
  );
}
