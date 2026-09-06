import { GuestProvider } from "@/invitations/kit/guest/GuestProvider";
import { getRuntimeImplementation } from "./registry";
import { ThemeProvider } from "./ThemeProvider";
import type { InvitationData } from "./types";

export async function InvitationRuntime({ data }: { data: InvitationData }) {
  const entry = getRuntimeImplementation(data.release);
  if (!entry) return null;

  const implementationModule = await entry.load();
  const Implementation = implementationModule.default;

  return (
    <ThemeProvider theme={entry.theme} overrides={data.theme}>
      <GuestProvider guest={data.guest}>
        <Implementation data={data} />
      </GuestProvider>
    </ThemeProvider>
  );
}
