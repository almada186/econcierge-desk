"use client";

import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "secondary" | "ghost";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-neutral-900 text-white hover:bg-neutral-800 disabled:bg-neutral-300",
  secondary:
    "bg-neutral-100 text-neutral-900 hover:bg-neutral-200 disabled:opacity-50",
  ghost: "bg-transparent text-neutral-700 hover:bg-neutral-100",
};

// Objetivo táctil grande (min-h 56px) para uso operativo móvil.
export function Button({
  variant = "primary",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(
        "min-h-touch inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed",
        variants[variant],
        className,
      )}
    >
      {loading && (
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
