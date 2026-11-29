"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** Eski bağlantıları bozmadan temiz /operator adresine taşır. */
export default function LegacyPanelRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/operator"); }, [router]);
  return <div className="flex min-h-[40vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="animate-spin text-primary" /> Opening operator console…</div>;
}
