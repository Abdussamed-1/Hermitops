"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SignInButton, useAuth, useUser } from "@clerk/clerk-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HeartHandshake, Loader2, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { clerkEnabled } from "@/lib/clerk";
import { createSupabaseClient, supabaseEnabled, type OperatorRecord } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface OperatorContextValue {
  /** Supabase + Clerk anahtarları tanımlı mı (yani gerçek yetki denetimi yapılıyor mu). */
  configured: boolean;
  operator: OperatorRecord | null;
  isAdmin: boolean;
  /** Oturum açan kullanıcının Clerk kimliği (operatör yönetimi için). */
  clerkUserId: string | null;
  /** Clerk token'ı ile imzalı Supabase istemcisi (configured değilse null). */
  client: SupabaseClient | null;
  /** Clerk oturum token'ı (canlıda ajan ucunu operatör olarak açmak için); yoksa null. */
  getToken: () => Promise<string | null>;
}

const OperatorContext = createContext<OperatorContextValue | null>(null);

export function useOperatorContext(): OperatorContextValue {
  const ctx = useContext(OperatorContext);
  if (!ctx) throw new Error("useOperatorContext must be used within OperatorGate");
  return ctx;
}

/** Operatör alanını yetki arkasına alır. Anahtarlar yoksa dev modunda açıp uyarı gösterir. */
export function OperatorGate({ children }: { children: React.ReactNode }) {
  // Clerk ya da Supabase yapılandırılmadıysa gerçek denetim yapılamaz → yerel geliştirme için aç.
  if (!clerkEnabled || !supabaseEnabled) {
    return (
      <OperatorContext.Provider value={{ configured: false, operator: null, isAdmin: false, clerkUserId: null, client: null, getToken: async () => null }}>
        <DevNotice />
        {children}
      </OperatorContext.Provider>
    );
  }
  return <GuardedOperator>{children}</GuardedOperator>;
}

function GuardedOperator({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const client = useMemo(() => createSupabaseClient(() => getToken()), [getToken]);
  const [state, setState] = useState<{ loading: boolean; operator: OperatorRecord | null; error: string | null }>({
    loading: true,
    operator: null,
    error: null,
  });

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      setState({ loading: false, operator: null, error: null });
      return;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    client
      .from("operators")
      .select("*")
      .eq("clerk_user_id", userId)
      .eq("active", true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setState({ loading: false, operator: null, error: error.message });
        else setState({ loading: false, operator: (data as OperatorRecord) ?? null, error: null });
      });
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, userId, client]);

  if (!isLoaded || state.loading) return <Centered><Loader2 className="animate-spin text-primary" /> <span className="text-muted-foreground">Checking access…</span></Centered>;

  if (!isSignedIn) {
    return (
      <AccessCard
        icon={<ShieldCheck className="text-primary" />}
        title="Operator sign-in"
        description="Sign in with your account to access the operator console. Your authorization is verified from the database."
      >
        <SignInButton mode="modal"><Button className="w-full">Sign in</Button></SignInButton>
        <VolunteerLink />
      </AccessCard>
    );
  }

  if (!state.operator) {
    return (
      <AccessCard
        icon={<ShieldAlert className="text-amber-500" />}
        title="No access"
        description={state.error
          ? `Could not read authorization: ${state.error}`
          : `${user?.primaryEmailAddress?.emailAddress ?? "This account"} is not an operator yet. Check the public contribution standards and apply for automatic review.`}
      >
        <Link href="/access"><Button className="w-full"><Sparkles size={16} /> View eligibility and apply</Button></Link>
        <VolunteerLink primary />
      </AccessCard>
    );
  }

  return (
    <OperatorContext.Provider
      value={{
        configured: true,
        operator: state.operator,
        isAdmin: state.operator.role === "admin",
        clerkUserId: userId,
        client,
        getToken: async () => (await getToken()) ?? null,
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}

function DevNotice() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
      <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-500" />
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">Development mode:</span> Operator authorization is not being
        verified because the Clerk/Supabase keys are not set. In production, add the public Clerk and
        Supabase variables to the Vercel Production environment and redeploy.
      </p>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm">{children}</div>;
}

function AccessCard({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-md items-center">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border bg-muted/40">{icon}</div>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">{children}</CardContent>
      </Card>
    </div>
  );
}

function VolunteerLink({ primary }: { primary?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center justify-center gap-2">
      <Button variant={primary ? "default" : "outline"} className="w-full"><HeartHandshake size={16} /> Back to volunteer panel</Button>
    </Link>
  );
}
