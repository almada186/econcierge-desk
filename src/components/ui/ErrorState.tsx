"use client";

import { Button } from "./Button";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

// Estado de error con reintento, pensado para micro-cortes de red local.
export function ErrorState({
  title = "No se pudo cargar",
  message = "Revisa tu conexión e inténtalo de nuevo.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <div className="text-4xl">⚠️</div>
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">{title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" className="max-w-xs" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}
