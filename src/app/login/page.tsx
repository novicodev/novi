import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Iniciar sesión — Novi",
  description: "Acceso privado para el equipo de Novi.",
};

export default function LoginPage() {
  return (
    <main className="landing flex min-h-screen items-center px-6 py-10">
      <div className="mx-auto flex w-full max-w-md flex-col gap-10">
        <Link href="/" className="text-sm uppercase tracking-[0.28em]">
          ← Novi
        </Link>
        <header className="flex flex-col gap-3">
          <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
            Acceso privado
          </p>
          <h1 className="text-4xl font-medium tracking-tight">Iniciar sesión</h1>
          <p className="text-[var(--muted-warm)]">
            Usa las credenciales del equipo para continuar.
          </p>
        </header>
        <LoginForm />
      </div>
    </main>
  );
}
