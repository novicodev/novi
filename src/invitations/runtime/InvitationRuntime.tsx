import type { ComponentType } from "react";
import { GuestProvider } from "@/invitations/kit/guest/GuestProvider";
import { getRuntimeImplementation } from "./registry";
import { ThemeProvider } from "./ThemeProvider";
import {
  isSharedRuntimeDocument,
  isRosaDocument,
  type InvitationData,
  type RuntimeInvitationData,
  type SharedRuntimeInvitationData,
} from "./types";

export async function InvitationRuntime({ data }: { data: RuntimeInvitationData }) {
  const entry = getRuntimeImplementation(data.release);
  if (!entry || (entry.release.implementationKey === "rosa-ceremonial" && !isRosaDocument(data))) return null;

  const implementationModule = await entry.load();
  if (isRosaDocument(data)) {
    const RosaImplementation = implementationModule.default as ComponentType<{ data: import("../implementations/rosa-ceremonial/v1/project").RosaInvitationData }>;
    return <RosaImplementation data={data} />;
  }
  if (isSharedRuntimeDocument(data)) {
    const SharedImplementation = implementationModule.default as ComponentType<{
      data: SharedRuntimeInvitationData;
    }>;
    return <SharedImplementation data={data} />;
  }

  const LegacyImplementation = implementationModule.default as ComponentType<{
    data: InvitationData;
  }>;

  return (
    <ThemeProvider theme={entry.theme} overrides={data.theme}>
      <GuestProvider guest={data.guest}>
        <LegacyImplementation data={data} />
      </GuestProvider>
    </ThemeProvider>
  );
}
