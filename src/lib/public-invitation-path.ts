/** Public route selection stays independent from the event's internal slug. */
export function buildProjectPublicInvitationPath(
  projectSlug: string,
  hasPublishedRuntime: boolean,
): string {
  return hasPublishedRuntime ? `/i/${projectSlug}` : `/${projectSlug}`;
}
