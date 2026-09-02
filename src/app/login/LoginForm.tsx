"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getLoginErrorMessage } from "@/lib/auth/login";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(formData: FormData) {
    setError(null);
    setIsSubmitting(true);

    try {
      const { error: signInError } = await createClient().auth.signInWithPassword({
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      });

      if (signInError) {
        setError(getLoginErrorMessage(signInError));
        setIsSubmitting(false);
        return;
      }
    } catch (cause) {
      setError(getLoginErrorMessage(cause));
      setIsSubmitting(false);
      return;
    }

    router.replace("/admin/projects");
    router.refresh();
  }

  return (
    <form
      action={handleSubmit}
      className="flex flex-col gap-5"
      aria-label="Iniciar sesión"
    >
      <label className="flex flex-col gap-2 text-sm font-medium">
        Correo electrónico
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-md border px-3 py-2 font-normal"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="rounded-md border px-3 py-2 font-normal"
        />
      </label>
      <p role="alert" aria-live="polite" className="min-h-5 text-sm text-red-700">
        {error}
      </p>
      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-full bg-[var(--ink)] px-8 py-3 font-semibold uppercase tracking-[0.18em] text-[var(--ivory)] disabled:opacity-60"
      >
        {isSubmitting ? "Entrando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
