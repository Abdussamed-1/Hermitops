"use client";
import { SignedIn, SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/clerk-react";
import { Cpu, Loader2, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { clerkEnabled } from "@/lib/clerk";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Gönüllü alanı yalnızca Clerk oturumu doğrulandıktan sonra çizilir. */
export function VolunteerGate({ children }: { children: React.ReactNode }) {
  if (!clerkEnabled) return <AuthConfigurationError />;
  return <AuthenticatedVolunteerGate>{children}</AuthenticatedVolunteerGate>;
}

function AuthenticatedVolunteerGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>Checking your session…</span>
      </div>
    );
  }

  if (isSignedIn) return <>{children}</>;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 py-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:py-20">
      <div className="space-y-6">
        <span className="eyebrow"><Sparkles /> Join distributed computing</span>
        <h1 className="text-balance text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Sign in before contributing compute.</h1>
        <p className="max-w-xl text-lg leading-8 text-muted-foreground">Your session keeps contributions, compute limits and payment information tied to your account.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="feature-line"><Cpu /> Controlled execution in the browser</div>
          <div className="feature-line"><ShieldCheck /> Stop anytime</div>
        </div>
      </div>
      <Card className="glass-card border-white/10">
        <CardHeader>
          <CardTitle className="text-xl">Continue with your volunteer account</CardTitle>
          <CardDescription>
            Sign in to open the compute dashboard. No worker connection is started before your session is verified.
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
  );
}

function AuthConfigurationError() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center py-12">
      <Card className="glass-card w-full border-destructive/30">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <CardTitle>Sign-in is temporarily unavailable</CardTitle>
          <CardDescription>
            Authentication is not configured for this deployment. The volunteer dashboard remains locked for your security.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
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
