/* eslint-disable @next/next/no-img-element */
import { fraunces } from "@/components/landing/fonts";
import { Wordmark } from "@/components/landing/Wordmark";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { artCrop } from "@/lib/portfolio/artCrop";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, family = getPortfolioFamily(id);
  const serif = { fontFamily: "var(--font-fraunces), serif", fontWeight: 350, letterSpacing: "-.018em" } as const;
  return <div className={`landing ${fraunces.variable}`} style={{ position: "fixed", inset: 0, width: 1200, height: 630, overflow: "hidden", zIndex: 99, background: "var(--ivory)", color: "var(--ink)" }}>
    <style>{"aside,footer{display:none!important}"}</style>
    <div style={{ position: "absolute", left: 0, right: 0, top: 574, borderTop: "2px solid var(--ink)" }} />
    {family ? <>
      <div style={{ position: "absolute", left: 72, top: 66 }}><Wordmark className="h-[84px] w-auto" /></div>
      <div style={{ position: "absolute", left: 72, bottom: 104, width: 620 }}>
        <p style={{ ...serif, fontSize: 40, color: "var(--muted-warm)", fontWeight: 300 }}>N°{family.number}</p>
        <p style={{ ...serif, fontSize: family.name.length > 13 ? 84 : 98, lineHeight: 1.02, marginTop: 6 }}>{family.name}</p>
        <p style={{ ...serif, fontStyle: "italic", fontWeight: 300, fontSize: 42, lineHeight: 1.2, marginTop: 18, color: "var(--wine)" }}>{family.catalogEventType === "first-communion" ? "Invitación de Primera Comunión" : "Invitación de XV años"}</p>
      </div>
      <div style={{ position: "absolute", right: 84, top: 58, width: 392, height: 516, borderRadius: "999px 999px 0 0", overflow: "hidden" }}><img src={family.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", ...artCrop(family.thumbnail) }} /></div>
    </> : <>
      <div style={{ position: "absolute", left: 330, top: 60, width: 540, height: 514, borderRadius: "999px 999px 0 0", background: "var(--wine)", color: "var(--ivory)", textAlign: "center", ...serif }}>
        <p style={{ marginTop: 176, fontSize: 82, lineHeight: 1.04 }}>Tienes una<br /><em style={{ fontWeight: 300, color: "#f0c9b8" }}>invitación.</em></p>
        <p style={{ marginTop: 34, fontFamily: "var(--font-sans)", fontWeight: 400, letterSpacing: 0, fontSize: 28, color: "#e9dcd3" }}>Ábrela para ver los detalles</p>
      </div>
    </>}
  </div>;
}
