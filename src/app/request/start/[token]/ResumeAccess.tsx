"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
export function ResumeAccess() {
  const [message, setMessage] = useState("");
  return <details className="mt-4 rounded-lg border p-4"><summary>Guardar y reanudar</summary><p className="my-2 text-sm">Conserva este enlace privado. Caduca a los 30 días y permite continuar desde otro dispositivo.</p><Button type="button" variant="outline" onClick={async () => {
    try { await navigator.clipboard.writeText(window.location.href); setMessage("Enlace privado copiado."); }
    catch { setMessage("Puedes copiar la dirección de esta página desde tu navegador."); }
  }}>Copiar enlace privado</Button>{message && <p role="status" className="mt-2 text-sm">{message}</p>}</details>;
}
