"use client";

import { usePathname } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAdminSession } from "@/hooks/useAdminSession";
import { ListSkeleton } from "@/components/ui/Skeleton";

// El login se renderiza "pelado"; el resto pasa por el guard de sesión admin
// (el middleware ya bloquea, esto es defensa en profundidad en el cliente).
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/admin/login") {
    return (
      <div className="mx-auto min-h-screen w-full max-w-2xl bg-neutral-50">
        {children}
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useAdminSession();

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl bg-neutral-50">
      {isLoading || !data ? (
        <div className="p-4">
          <ListSkeleton rows={4} />
        </div>
      ) : (
        <>
          <AdminNav name={data.profile.full_name} />
          {children}
        </>
      )}
    </div>
  );
}
