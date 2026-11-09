/** Read evidence only. Activation and guest authorization remain server gates. */
export interface ActivationEvidence {
  ready: boolean;
  guestAllowed: boolean;
  accepted: boolean;
  cancelled: boolean;
  total: number | null;
  deposit: number | null;
  confirmedAddons: string[] | null;
  requestedAddons: string[] | null;
  orderUpdatedAt: string;
}

export function activationProgress(evidence: ActivationEvidence | null, paid: number | null, access: boolean) {
  const threshold = evidence?.total == null ? null : evidence.deposit ?? evidence.total;
  const missing = threshold === null || paid === null ? null : Math.max(threshold - paid, 0);
  let next: "reload" | "scope" | "payment" | "review" | "activate" | "access";
  if (!evidence || paid === null) next = "reload";
  else if (access && evidence.ready) next = "access";
  else if (evidence.cancelled || !evidence.accepted || evidence.confirmedAddons === null || threshold === null) next = "scope";
  else if (evidence.ready) next = "activate";
  else if (missing !== null && missing > 0) next = "payment";
  else next = "review";
  return { threshold, missing, next };
}
