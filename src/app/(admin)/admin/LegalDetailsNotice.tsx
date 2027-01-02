import { readLegalSeller } from "@/lib/legal/seller";

/** Names what is missing, never the values. Gone once the legal texts are live. */
export function LegalDetailsNotice() {
  const { seller, problems } = readLegalSeller();
  if (seller) return null;
  return <section aria-label="Textos legales" className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
    <h2 className="font-medium">Los textos legales no están publicados</h2>
    <p className="mt-1">Faltan datos en las variables de Vercel. Hasta completarlos, el sitio no muestra las condiciones de venta y nadie puede pagar en línea.</p>
    <ul className="mt-2 list-disc pl-5">{problems.map(({ variable, reason }) => <li key={variable}><code className="break-all">{variable}</code>: {reason}</li>)}</ul>
  </section>;
}
