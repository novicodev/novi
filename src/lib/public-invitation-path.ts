/** Project invitations always use the canonical public route. */
export function buildProjectPublicInvitationPath(projectSlug: string): string {
  return `/${projectSlug}`;
}
