import type { Metadata } from "next";
import Link from "next/link";
import { RequestForm } from "./RequestForm";
import { WizardShell } from "./wizard/WizardShell";

export const metadata: Metadata = {
  title: "Solicita tu invitación — Novi",
  description: "Cuéntanos sobre tu evento y el equipo de Novi preparará una invitación digital a medida.",
};

export default function RequestPage() {
  return (
    <main className="landing min-h-screen px-6 py-10">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-12">
        <Link href="/" className="text-sm uppercase tracking-[0.28em]">← Novi</Link>
        <header className="flex flex-col gap-5">
          <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">Tu evento empieza aquí</p>
          <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Solicita tu invitación.</h1>
          <p className="max-w-xl text-lg text-[var(--muted-warm)]">Cuéntanos lo esencial. Nosotros nos encargamos de convertirlo en una experiencia digital memorable.</p>
        </header>
        <section className="flex flex-col gap-6">
          <h2 className="text-xl font-medium">Crea tu proyecto al instante</h2>
          <WizardShell />
        </section>
        <section className="flex flex-col gap-6">
          <h2 className="text-xl font-medium">¿Prefieres que te asesoremos?</h2>
          <RequestForm />
        </section>
      </div>
    </main>
  );
}
