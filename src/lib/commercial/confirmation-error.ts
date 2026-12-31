type RpcError = { code?: string | null; message?: string | null };
type ConfirmationFailure = { error: string; code: string };

/**
 * Reasons raised by `confirm_base_invitation_request` that the administrator can act on.
 * The application validates the scope first, so "Undeliverable" here means that the
 * database is behind the deployed code: a pending migration.
 */
const KNOWN_REASONS: Record<string, ConfirmationFailure> = {
  "Undeliverable commercial scope": {
    error: "El pedido no se creó: la base de datos no acepta estos extras con este diseño. Revisa si falta aplicar una migración de Novi antes de volver a intentarlo",
    code: "UNDELIVERABLE_SCOPE",
  },
  "Commercial revision conflict": { error: "El pedido no se creó: la solicitud cambió desde que la abriste. Recarga y revisa antes de confirmar", code: "REVISION_CONFLICT" },
  "Intake revision conflict": { error: "El pedido no se creó: el borrador del cliente cambió. Recarga y revisa antes de confirmar", code: "REVISION_CONFLICT" },
  "Upload pending": { error: "El pedido no se creó: hay una foto de la solicitud que no terminó de subir", code: "UPLOAD_PENDING" },
};

/** What the administrator reads when the confirmation RPC fails. */
export function confirmationFailure(error: RpcError): ConfirmationFailure {
  // P0001 is a `raise exception` of our own function: it rolled back, nothing was saved.
  if (error.code === "P0001") {
    return KNOWN_REASONS[error.message ?? ""]
      ?? { error: "El pedido no se creó: la base de datos lo rechazó. El motivo quedó en los registros del servidor", code: "DB_ERROR" };
  }
  // Anything else (a lost connection, for example) does not prove whether it was saved.
  return { error: "No pudimos confirmar el pedido. Recarga y revisa su estado", code: "DB_ERROR" };
}

/** `details` and `hint` stay out of the log: they can quote row values of the client. */
export function logConfirmationFailure(error: RpcError, scope: { requestId: string; design: string; addons: readonly string[]; replay: boolean }) {
  console.error("order_confirmation failed", { ...scope, code: error.code ?? null, message: error.message ?? null });
}
