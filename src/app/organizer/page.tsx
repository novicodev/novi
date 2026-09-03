import { OrganizerPortal } from "./OrganizerPortal";
import { getOrganizerRsvpLinkConfig } from "@/lib/actions/organizer-accounts";

export const dynamic = "force-dynamic";

export default async function OrganizerPage() {
  const linkConfig = await getOrganizerRsvpLinkConfig();
  return <OrganizerPortal linkConfig={linkConfig} />;
}
