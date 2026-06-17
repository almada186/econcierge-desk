"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";

const TABS = [
  { href: "/admin/dashboard", label: "KPIs" },
  { href: "/admin/catalog", label: "Catálogo" },
  { href: "/admin/staff", label: "Staff" },
];

export function AdminNav({ name }: { name: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await createClient().auth.signOut();
    queryClient.clear();
    router.replace("/admin/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="font-bold text-neutral-900">
          Admin · {name ?? "Hotel"}
        </span>
        <button
          onClick={signOut}
          className="rounded-xl bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-700"
        >
          Salir
        </button>
      </div>
      <nav className="flex gap-1 px-2 pb-2">
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "flex-1 rounded-xl px-4 py-2 text-center text-sm font-semibold transition",
                active
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 hover:bg-neutral-100",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
