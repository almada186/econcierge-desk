import { cn } from "@/lib/utils/cn";
import type { DepartmentMetric } from "@/hooks/useMetrics";

function fmtSeconds(s: number | null): string {
  if (s == null) return "—";
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

// Volumen de pedidos por departamento (barra) + tiempo medio de aceptación,
// resaltando los cuellos de botella (aceptación media > T+3).
export function DepartmentVolume({ data }: { data: DepartmentMetric[] }) {
  const max = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.departmentId}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-semibold text-neutral-800">{d.name}</span>
            <span className="text-neutral-500">
              {d.total} pedidos · acept. {fmtSeconds(d.avgAcceptSeconds)}
              {d.bottleneck && (
                <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                  cuello de botella
                </span>
              )}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className={cn(
                "h-full rounded-full",
                d.bottleneck ? "bg-red-500" : "bg-neutral-800",
              )}
              style={{ width: `${(d.total / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
      {data.length === 0 && (
        <p className="text-sm text-neutral-400">Sin datos todavía.</p>
      )}
    </div>
  );
}
