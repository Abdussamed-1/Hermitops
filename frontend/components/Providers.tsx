"use client";
import { ClerkProvider } from "@clerk/clerk-react";
import { CLERK_PUBLISHABLE_KEY, clerkEnabled } from "@/lib/clerk";
import { ClerkVolunteerIdentity } from "@/components/VolunteerIdentity";

// Clerk anahtarı varsa istemci sağlayıcısıyla sarar; yoksa olduğu gibi geçirir.
export function Providers({ children }: { children: React.ReactNode }) {
  if (!clerkEnabled) return <>{children}</>;
  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      appearance={{
        variables: {
          colorPrimary: "#10b981",
          borderRadius: "0.9rem",
          fontFamily: "var(--font-sans)",
        },
      }}
    >
      <ClerkVolunteerIdentity>{children}</ClerkVolunteerIdentity>
    </ClerkProvider>
  );
}
