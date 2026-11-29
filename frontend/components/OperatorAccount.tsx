"use client";
import { SignedIn, UserButton } from "@clerk/clerk-react";
import { clerkEnabled } from "@/lib/clerk";

/** Operatör başlığındaki hesap düğmesi (Clerk kapalıysa hiçbir şey çizmez). */
export function OperatorAccount() {
  if (!clerkEnabled) return null;
  return (
    <SignedIn>
      <UserButton afterSignOutUrl="/" />
    </SignedIn>
  );
}
