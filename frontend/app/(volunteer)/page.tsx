"use client";

import { useEffect, useState } from "react";
import { Activity, CheckCircle2, CircleDollarSign, Cpu, Gauge, Pause, Radio, ShieldCheck, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { connectPhantom } from "@/lib/phantom";
import { useVolunteer } from "@/lib/useVolunteer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn, short } from "@/lib/utils";
import { useVolunteerIdentity } from "@/components/VolunteerIdentity";
import { createWorkerId } from "@/lib/workerIdentity";
import { ComputeNetwork, ConnectionRail } from "@/components/ComputeNetwork";

const WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default function VolunteerPage() {
  const { ui, running, start, stop } = useVolunteer();
  const { clerkUserId, ready: identityReady } = useVolunteerIdentity();
  const [wallet, setWallet] = useState("");
  const [cpu, setCpu] = useState<"low" | "medium" | "high">("medium");
  const [walletMsg, setWalletMsg] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const checkHealth = () => api.health()
      .then((health) => { if (!cancelled) setOnline(health.ok); })
      .catch(() => { if (!cancelled) setOnline(false); });
    checkHealth();
    const interval = setInterval(checkHealth, 5000);
    try {
      const saved = localStorage.getItem("vc.wallet");
      if (saved) setWallet(saved);
    } catch {
      // Özel pencere gibi kalıcı depolamanın kapalı olduğu durumlarda adres bellekte kalır.
    }
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  async function connectWallet() {
    setWalletMsg("Phantom açılıyor…");
    try {
      const { address } = await connectPhantom();
      setWallet(address);
      try { localStorage.setItem("vc.wallet", address); } catch { /* kalıcılık isteğe bağlı */ }
      setWalletMsg(`Phantom bağlı: ${short(address)} (Devnet)`);
    } catch (error) {
      setWalletMsg(error instanceof Error ? error.message : String(error));
    }
  }

  async function begin() {
    const address = wallet.trim();
    if (address && !WALLET_RE.test(address)) {
      setWalletMsg("Bu bir Solana adresine benzemiyor. Adresi düzeltin ya da alanı boş bırakın.");
      return;
    }
    setStarting(true);
    try {
      const workerId = await createWorkerId(clerkUserId);
      start({ cpu, wallet: WALLET_RE.test(address) ? address : null, workerId, impl: "wasm" });
    } catch (error) {
      setWalletMsg(error instanceof Error ? error.message : "Worker kimliği oluşturulamadı.");
    } finally {
      setStarting(false);
    }
  }

  const workerConnected = running && ui.connCls === "ok";
  const networkHealthy = running ? workerConnected : online === true;
  const networkLabel = workerConnected
    ? "Worker bağlı ve iş talep ediyor"
    : running
      ? "HTTP hazır; worker bağlantısı kuruluyor"
      : online
        ? "Çevrimiçi ve iş kabul ediyor"
        : online === false
          ? "Şu anda erişilemiyor"
          : "Bağlantı kontrol ediliyor";

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section className="grid gap-10 py-4 lg:grid-cols-[1fr_.88fr] lg:items-center lg:py-8">
        <div className="space-y-5">
          <span className="eyebrow"><Activity /> Gönüllü işlem ağı</span>
          <h1 className="text-balance text-4xl font-semibold tracking-[-0.045em] sm:text-6xl">Boştaki gücün,<br /><span className="text-primary">ortak bir sonuca</span> dönüşsün.</h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Tarayıcın açıkken doğrulanabilir küçük görevler alır. Kaynak sınırını sen belirlersin;
            istediğin an durdurur, katkını canlı izlersin.
          </p>
          <div className="grid max-w-xl grid-cols-3 gap-3 pt-2">
            <HeroMetric icon={ShieldCheck} label="Güvenli" value="İzole" />
            <HeroMetric icon={Gauge} label="Kontrollü" value="Sen seç" />
            <HeroMetric icon={CircleDollarSign} label="Ödeme" value="Devnet" />
          </div>
        </div>
        <ComputeNetwork running={running} connected={workerConnected} done={ui.done} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-y py-4">
        <div className="flex items-center gap-3">
          <span className={cn("h-2.5 w-2.5 rounded-full", networkHealthy ? "pulse-soft bg-emerald-500" : running ? "bg-amber-500" : online === false ? "bg-destructive" : "bg-muted-foreground")} />
          <div>
            <p className="text-sm font-medium">Koordinatör ağı</p>
            <p className="text-xs text-muted-foreground">{networkLabel}</p>
          </div>
        </div>
        <Badge variant={networkHealthy ? "success" : !running && online === false ? "destructive" : "secondary"}>{workerConnected ? "worker bağlı" : running ? "bağlanıyor" : online ? "HTTP hazır" : online === false ? "çevrimdışı" : "kontrol ediliyor"}</Badge>
      </div>

      {!running ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_.72fr]">
          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/25">
              <CardTitle className="flex items-center gap-2 text-xl"><Cpu className="text-primary" /> Katkı ayarları</CardTitle>
              <CardDescription>İş talebini göndermeden önce kaynak ve ödeme tercihlerini belirle.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Wallet size={15} /> Ödeme adresi <span className="font-normal text-muted-foreground">(isteğe bağlı)</span></Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={wallet} onChange={(event) => setWallet(event.target.value)} placeholder="Solana Devnet adresi" />
                  <Button variant="outline" onClick={connectWallet} className="shrink-0">Phantom bağla</Button>
                </div>
                {walletMsg && <p className="text-sm text-muted-foreground">{walletMsg}</p>}
              </div>

              <div className="space-y-2">
                <Label>İşlem gücü sınırı</Label>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="İşlem gücü sınırı">
                  {(["low", "medium", "high"] as const).map((level) => {
                    const text = { low: ["Düşük", "5 sn ara"], medium: ["Dengeli", "1 sn ara"], high: ["Yüksek", "ara yok"] }[level];
                    return (
                      <button key={level} type="button" role="radio" aria-checked={cpu === level} onClick={() => setCpu(level)} className={cn("rounded-xl border p-3 text-left transition", cpu === level ? "border-primary bg-primary/10 ring-1 ring-primary" : "bg-background hover:border-primary/40")}>
                        <span className="block text-sm font-semibold">{text[0]}</span>
                        <span className="text-xs text-muted-foreground">{text[1]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button onClick={begin} disabled={!online || !identityReady || starting} size="lg" className="w-full"><Radio /> {starting ? "Worker hazırlanıyor…" : "İş talep et ve katkıyı başlat"}</Button>
            </CardContent>
          </Card>

          <Card className="bg-foreground text-background dark:bg-card dark:text-foreground">
            <CardHeader><CardTitle>Nasıl çalışır?</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <FlowStep index="01" title="Bağlan" text="Tarayıcın koordinatöre güvenli bir WebSocket bağlantısı açar." />
              <FlowStep index="02" title="İş talep et" text="Uygun olduğun bildirilir ve sıradaki görev otomatik atanır." />
              <FlowStep index="03" title="Doğrula ve tamamla" text="WASM görevi izole çalışır; sonuç koordinatör tarafından doğrulanır." />
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="overflow-hidden border-primary/30">
          <CardHeader className="border-b bg-primary/5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl"><span className={cn("h-2.5 w-2.5 rounded-full", workerConnected ? "pulse-soft bg-primary" : "bg-amber-500")} /> {workerConnected ? "Worker bağlı" : "Worker bağlantısı kuruluyor"}</CardTitle>
                <CardDescription className="mt-1">{workerConnected ? "İş talebi gönderildi; koordinatör yeni bir görev atadığında otomatik başlayacak." : "Coordinator WebSocket bağlantısı bekleniyor. Bağlantı kurulamazsa hedef adres aşağıda gösterilir."}</CardDescription>
              </div>
              <Badge variant={ui.connCls === "ok" ? "success" : ui.connCls === "err" ? "destructive" : "secondary"}>{ui.conn}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <ConnectionRail connected={workerConnected} running={running} />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SessionMetric icon={Radio} label="Kuyruk durumu" value={ui.state} />
              <SessionMetric icon={CheckCircle2} label="Tamamlanan" value={String(ui.done)} />
              <SessionMetric icon={Cpu} label="Worker kimliği" value={short(ui.workerId)} />
              <SessionMetric icon={Gauge} label="Çalıştırıcı" value={ui.impl.toUpperCase()} />
            </div>
            <div className="rounded-xl border bg-muted/30 p-4 text-sm"><span className="font-medium">Son görev</span><span className="ml-2 text-muted-foreground">{ui.last}</span></div>
            <Button variant="outline" onClick={stop} className="w-full border-destructive/30 text-destructive hover:bg-destructive/10"><Pause /> Katkıyı durdur</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function HeroMetric({ icon: Icon, label, value }: { icon: typeof Cpu; label: string; value: string }) {
  return <div className="metric-card"><Icon className="mb-3 text-primary" size={19} /><span className="block text-xs text-muted-foreground">{label}</span><span className="text-sm font-semibold">{value}</span></div>;
}

function SessionMetric({ icon: Icon, label, value }: { icon: typeof Cpu; label: string; value: string }) {
  return <div className="metric-card min-w-0"><Icon className="mb-3 text-primary" size={18} /><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 truncate text-sm font-semibold" title={value}>{value}</div></div>;
}

function FlowStep({ index, title, text }: { index: string; title: string; text: string }) {
  return <div className="flex gap-3"><span className="font-mono text-xs text-primary">{index}</span><div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-sm leading-6 opacity-65">{text}</p></div></div>;
}
