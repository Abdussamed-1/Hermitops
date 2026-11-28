"use client";

import { createContext, useContext } from "react";
import { useUser } from "@clerk/clerk-react";

interface VolunteerIdentityValue {
  clerkUserId: string | null;
  ready: boolean;
}

const VolunteerIdentityContext = createContext<VolunteerIdentityValue>({
  clerkUserId: null,
  ready: true,
});

/** Clerk oturumunu uygulamanın geri kalanına ham kullanıcı profili taşımadan açar. */
export function ClerkVolunteerIdentity({ children }: { children: React.ReactNode }) {
  const { isLoaded, user } = useUser();
  return (
    <VolunteerIdentityContext.Provider value={{ clerkUserId: user?.id ?? null, ready: isLoaded }}>
      {children}
    </VolunteerIdentityContext.Provider>
  );
}

export function useVolunteerIdentity() {
  return useContext(VolunteerIdentityContext);
}
