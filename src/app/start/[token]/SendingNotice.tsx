import Link from "next/link";

/** Sending the form is what starts the personalized work, so the client reads it here. */
export function SendingNotice({ action }: { action: string }) {
  return <div className="onboarding-note flex flex-col gap-2" data-testid="sending-notice">
    <p>Al tocar «{action}» nos pides empezar tu invitación. Desde ese momento no hay devolución si te arrepientes, como dicen las <Link href="/condiciones" target="_blank" className="underline underline-offset-4">condiciones de venta</Link>.</p>
    <p>Si la celebración es de un menor de edad, confirmas que eres su representante legal o que tienes su autorización.</p>
  </div>;
}
