import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { fraunces } from "@/components/landing/fonts";
import { Wordmark } from "@/components/landing/Wordmark";
import { artCrop } from "@/lib/portfolio/artCrop";
import { cn } from "@/lib/utils";
import styles from "./FormShell.module.css";

/** Frame shared by every page where a client gives data to Novi. */
export function FormShell({ aside, children, narrow = false }: { aside?: ReactNode; children: ReactNode; narrow?: boolean }) {
  return (
    <div className={cn("landing novi-onboarding", fraunces.variable, styles.shell)}>
      <header className={styles.header}>
        <Link href="/" aria-label="Novi, inicio"><Wordmark className={styles.logo} /></Link>
        {aside}
      </header>
      <main className={cn(styles.main, narrow && styles.narrow)}>{children}</main>
    </div>
  );
}

/** The chosen design inside the brand arch, beside the form on a desk and above it on a phone. */
export function DesignCover({ design, children, ...props }: { design: { name: string; thumbnail?: string; alt?: string }; children?: ReactNode } & React.ComponentPropsWithoutRef<"section">) {
  return (
    <section {...props} className={styles.cover}>
      {design.thumbnail && <span className={styles.arch}><Image src={design.thumbnail} alt={design.alt ?? ""} fill sizes="(max-width: 899px) 64px, 260px" style={artCrop(design.thumbnail)} /></span>}
      <div className={styles.coverText}><p className={styles.coverLabel}>Tu diseño</p><p className={styles.coverName}>{design.name}</p></div>
      {children}
    </section>
  );
}

export function CoverLayout({ cover, children, ...props }: { cover: ReactNode; children: ReactNode } & React.ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={styles.layout}><div className={styles.side}>{cover}</div><div className={styles.content}>{children}</div></div>;
}
