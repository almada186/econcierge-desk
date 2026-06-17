"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

interface LoginFormProps {
  redirectTo?: string;
  sessionKey?: string; // queryKey de la sesión a invalidar tras entrar
}

export function LoginForm({
  redirectTo = "/staff/dashboard",
  sessionKey = "staff-session",
}: LoginFormProps = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      setError("Credenciales no válidas.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: [sessionKey] });
    router.replace(redirectTo);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium text-neutral-600">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-touch w-full rounded-2xl border border-neutral-300 px-4 text-lg outline-none focus:border-neutral-900"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium text-neutral-600">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-touch w-full rounded-2xl border border-neutral-300 px-4 text-lg outline-none focus:border-neutral-900"
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <Button type="submit" loading={loading} className="min-h-[56px]">
        Entrar
      </Button>
    </form>
  );
}
