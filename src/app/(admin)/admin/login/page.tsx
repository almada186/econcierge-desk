"use client";

import { LoginForm } from "@/components/staff/LoginForm";

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen flex-col justify-center px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900">
          Econcierge · Admin
        </h1>
        <p className="mt-1 text-neutral-500">Acceso de administración.</p>
      </div>
      <LoginForm redirectTo="/admin/dashboard" sessionKey="admin-session" />
    </main>
  );
}
