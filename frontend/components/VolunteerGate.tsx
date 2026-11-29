"use client";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/clerk-react";
import { Cpu, ShieldCheck, Sparkles } from "lucide-react";
import { clerkEnabled } from "@/lib/clerk";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Clerk etkinse gönüllü alanını oturum arkasına alır; değilse içeriği doğrudan gösterir. */
export function VolunteerGate({ children }: { children: React.ReactNode }) {
  if (!clerkEnabled) return <>{children}</>;
  return (
    <>
      <SignedIn>{children}</SignedIn>
      <SignedOut>
        <div className="mx-auto grid max-w-5xl gap-8 py-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <span className="eyebrow"><Sparkles /> Join distributed computing</span>
            <h1 className="text-balance text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Turn your idle compute into safe work.</h1>
            <p className="max-w-xl text-lg leading-8 text-muted-foreground">Enter the Clerk-protected volunteer area; manage your compute limit and payment address in your own session.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="feature-line"><Cpu /> Controlled execution in the browser</div>
              <div className="feature-line"><ShieldCheck /> Stop anytime</div>
            </div>
          </div>
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-xl">Continue with your volunteer account</CardTitle>
              <CardDescription>
                Sign in so your contributions are attributed to you and to keep your payment history. No account? Create one from the same screen.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                <SignInButton mode="modal"><Button className="w-full">Sign in</Button></SignInButton>
                <SignUpButton mode="modal"><Button variant="outline" className="w-full">Create new account</Button></SignUpButton>
              </div>
            </CardContent>
          </Card>
        </div>
      </SignedOut>
    </>
  );
}

/** Gönüllü başlığındaki hesap düğmesi (Clerk kapalıysa hiçbir şey çizmez). */
export function VolunteerAccount() {
  if (!clerkEnabled) return null;
  return (
    <SignedIn>
      <UserButton afterSignOutUrl="/" />
    </SignedIn>
  );
}
