import Link from "next/link";
import { VolunteerGate, VolunteerAccount } from "@/components/VolunteerGate";
import { Activity, PanelsTopLeft } from "lucide-react";

// Gönüllü alanı: katkıda bulunanlar için sade, odaklı bir yüzey (operatör panelinden ayrı).
export default function VolunteerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="volunteer-shell min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/75 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="brand-mark"><Activity size={17} /></span>
            <span>Hermit<span className="text-primary">Ops</span></span>
            <span className="hidden rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground sm:inline">Gönüllü</span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/panel" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"><PanelsTopLeft size={16} /> <span className="hidden sm:inline">Operatör konsolu</span></Link>
            <VolunteerAccount />
          </div>
        </div>
      </header>
      <main className="container py-8 sm:py-12">
        <VolunteerGate>{children}</VolunteerGate>
      </main>
    </div>
  );
}
