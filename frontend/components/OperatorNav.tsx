"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Activity, LayoutDashboard, Network } from "lucide-react";

const items = [
  { href: "/panel", label: "İş paneli", desc: "oluştur ve dağıt", icon: LayoutDashboard },
  { href: "/kontrol", label: "Kontrol", desc: "ajan ve görev grafı", icon: Network },
  { href: "/benchmark", label: "Performans", desc: "WASM ve JS kıyası", icon: Activity },
];

export function OperatorNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-2 overflow-x-auto rounded-xl border bg-card/50 p-2 md:flex-col md:overflow-visible">
      {items.map((it) => {
        const active = path === it.href;
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              "flex min-w-max items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
              active ? "bg-primary text-primary-foreground shadow-lg shadow-primary/15" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <it.icon size={18} />
            <span className="flex flex-col"><span className="font-medium">{it.label}</span><span className="hidden text-xs opacity-70 md:block">{it.desc}</span></span>
          </Link>
        );
      })}
    </nav>
  );
}
