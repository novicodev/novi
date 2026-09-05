"use client";

import { createContext, useContext } from "react";
import type { InvitationGuest } from "@/invitations/runtime/types";

const GuestContext = createContext<InvitationGuest | null>(null);

export function GuestProvider({
  guest,
  children,
}: {
  guest: InvitationGuest | null;
  children: React.ReactNode;
}) {
  return <GuestContext.Provider value={guest}>{children}</GuestContext.Provider>;
}

export function useInvitationGuest(): InvitationGuest | null {
  return useContext(GuestContext);
}
