import type { Metadata } from "next";
import Link from "next/link";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { compileLuz } from "@/invitations/templates/luz-de-gracia/v1/compile";
import { luzDeGraciaFixtureInput } from "@/invitations/templates/luz-de-gracia/v1/fixtures";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Luz de Gracia — Demo de Primera Comunión — Novi",
  description: "Demo del diseño Luz de Gracia para Primera Comunión: marfil, olivo, oro antiguo y un arco ceremonial.",
  openGraph: {
    title: "Luz de Gracia — Demo de Primera Comunión — Novi",
    description: "Demo del diseño Luz de Gracia para Primera Comunión: marfil, olivo, oro antiguo y un arco ceremonial.",
    locale: "es_ES",
    type: "website",
  },
};

export default async function LuzDeGraciaDemoPage() {
  const compiled = compileLuz(luzDeGraciaFixtureInput());
  if (!compiled.ok) {
    throw new Error(compiled.errors.map((error) => error.message).join(" "));
  }
  const data = renderRuntimeConfig({ config: compiled.data, assets: [] });

  return (
    <div className={styles.page}>
      <aside className={styles.demoBar} aria-label="Información de la demo">
        <div className={styles.demoIdentity}>
          <span className={styles.demoTag}>Demo</span>
          <strong>Luz de Gracia</strong>
          <span className={styles.demoType}>Primera Comunión</span>
        </div>
        <p className={styles.demoNote}>Datos ficticios · Confirmación no activa</p>
        <Link href="/invitaciones" className={styles.demoBack}>
          <span aria-hidden="true">←</span> Todos los diseños
        </Link>
      </aside>

      <InvitationRuntime data={data} />

      <div className={styles.returnBar}>
        <p>Diseño Luz de Gracia · Una propuesta Novi para Primera Comunión.</p>
        <Link href="/invitaciones">Volver al catálogo</Link>
      </div>
    </div>
  );
}
