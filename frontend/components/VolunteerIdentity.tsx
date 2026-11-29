"use client";

import { createContext, useContext } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";

interface VolunteerIdentityValue {
  clerkUserId: string | null;
  ready: boolean;
  getToken: () => Promise<string | null>;
}

const VolunteerIdentityContext = createContext<VolunteerIdentityValue>({
  clerkUserId: null,
  ready: true,
  getToken: async () => null,
});

/** Clerk oturumunu uygulamanın geri kalanına ham kullanıcı profili taşımadan açar. */
export function ClerkVolunteerIdentity({ children }: { children: React.ReactNode }) {
  const { isLoaded, user } = useUser();
  const { getToken } = useAuth();
  return (
    <VolunteerIdentityContext.Provider value={{ clerkUserId: user?.id ?? null, ready: isLoaded, getToken: async () => (await getToken()) ?? null }}>
      {children}
    </VolunteerIdentityContext.Provider>
  );
}

export function useVolunteerIdentity() {
  return useContext(VolunteerIdentityContext);
}
