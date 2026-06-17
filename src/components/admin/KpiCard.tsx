import { cn } from "@/lib/utils/cn";

type Tone = "default" | "warn" | "danger" | "good";

const tones: Record<Tone, string> = {
  default: "bg-white",
  good: "bg-green-50",
  warn: "bg-amber-50",
  danger: "bg-red-50",
};

export function KpiCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-neutral-200 p-4",
        tones[tone],
      )}
    >
      <p className="text-sm font-medium text-neutral-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-neutral-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}
