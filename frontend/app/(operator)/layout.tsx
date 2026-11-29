import Link from "next/link";
import { OperatorNav } from "@/components/OperatorNav";
import { OperatorGate } from "@/components/OperatorGate";
import { OperatorAccount } from "@/components/OperatorAccount";
import { HeartHandshake } from "lucide-react";

// Operatör alanı: tek birleşik konsol + operatör yönetimi + kıyas (gönüllü alanından ayrı,
// Supabase yetkisi arkasında).
export default function OperatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="operator-shell min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/80 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/operator" className="flex items-center gap-3 font-semibold tracking-tight">
            <img src="/favicon.png" alt="HermitOps" className="h-8 w-8 rounded-[0.7rem] object-cover" />
            HermitOps <span className="hidden rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground sm:inline">Operator</span>
          </Link>
          <div className="flex items-center gap-3">
            <OperatorAccount />
            <Link href="/" className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-2 text-sm text-muted-foreground transition hover:text-foreground"><HeartHandshake size={16} /> Volunteer panel</Link>
          </div>
        </div>
      </header>
      <OperatorGate>
        <div className="container grid gap-6 py-6 md:grid-cols-[14rem_1fr] md:py-8">
          <aside className="md:sticky md:top-24 md:self-start">
            <OperatorNav />
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </OperatorGate>
    </div>
  );
}
