"use client";

import { useState } from "react";
import { ImageUploader } from "./ImageUploader";
import { Button } from "@/components/ui/Button";
import { useDamageReport } from "@/hooks/useDamageReport";

interface DamageReportFormProps {
  hotelId: string;
  // Pedido existente (staff) o función que lo crea/obtiene bajo demanda (huésped).
  orderId?: string;
  resolveOrderId?: () => Promise<string>;
  submitLabel?: string;
  onDone?: (orderId: string, path: string) => void;
}

// Formulario reutilizable: imagen (comprimida) → subir → insertar damage_reports.
export function DamageReportForm({
  hotelId,
  orderId,
  resolveOrderId,
  submitLabel = "Enviar reporte",
  onDone,
}: DamageReportFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [resolving, setResolving] = useState(false);
  const damage = useDamageReport();

  async function onSubmit() {
    if (!file) return;
    try {
      setResolving(true);
      const oid = orderId ?? (resolveOrderId ? await resolveOrderId() : null);
      setResolving(false);
      if (!oid) throw new Error("No hay pedido al que vincular el reporte.");

      const path = await damage.submit({ hotelId, orderId: oid, file });
      onDone?.(oid, path);
    } catch {
      setResolving(false);
      // El error ya queda reflejado en damage.error.
    }
  }

  const busy = resolving || damage.busy;

  return (
    <div className="space-y-4">
      <ImageUploader
        onChange={setFile}
        disabled={busy}
        uploading={damage.stage === "uploading"}
        progress={damage.progress}
      />

      {damage.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {damage.error}
        </p>
      )}

      <Button onClick={onSubmit} disabled={!file} loading={busy}>
        {damage.stage === "saving" ? "Guardando…" : submitLabel}
      </Button>
    </div>
  );
}
