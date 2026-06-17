"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/staff/LoginForm";
import { useStaffSession } from "@/hooks/useStaffSession";

export default function StaffLoginPage() {
  const router = useRouter();
  const { data, isSuccess } = useStaffSession();

  // Si ya hay una sesión de staff válida, ir directo al dashboard.
  useEffect(() => {
    if (isSuccess && data) router.replace("/staff/dashboard");
  }, [isSuccess, data, router]);

  return (
    <main className="flex min-h-screen flex-col justify-center px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900">Econcierge Desk</h1>
        <p className="mt-1 text-neutral-500">Acceso para el equipo.</p>
      </div>
      <LoginForm />
    </main>
  );
}
