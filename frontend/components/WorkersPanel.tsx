"use client";
import { useEffect, useState } from "react";
import { api, type Worker } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, short } from "@/lib/utils";
import { Activity, CircleDot, Cpu, RadioTower, ShieldCheck, Users } from "lucide-react";

/** Bağlı gönüllülerin canlı listesi ve o an hangi görevi çalıştırdıkları (iş dağıtımı görünümü). */
export function WorkersPanel({ intervalMs = 1500 }: { intervalMs?: number }) {
  const [workers, setWorkers] = useState<Worker[] | null>(null);
  const [reachable, setReachable] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const w = await api.workers();
        if (!cancelled) {
          setWorkers(w);
          setReachable(true);
        }
      } catch {
        if (!cancelled) setReachable(false);
      }
    };
    tick();
    const iv = setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [intervalMs]);

  const online = workers?.length ?? 0;
  const busy = workers?.filter((w) => w.busy).length ?? 0;
  const waiting = workers?.filter((w) => w.available && !w.busy).length ?? 0;
  const trusted = workers?.filter((w) => w.trusted).length ?? 0;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b bg-muted/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg"><RadioTower className="text-primary" /> Live job distribution</CardTitle>
            <CardDescription className="mt-1">Volunteers requesting work and the coordinator's live assignments.</CardDescription>
          </div>
          <Badge variant={!reachable ? "destructive" : online > 0 ? "success" : "secondary"}>{!reachable ? "no connection" : `${online} volunteers online`}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <DistributionMetric icon={Users} label="Online" value={online} />
          <DistributionMetric icon={Activity} label="Working" value={busy} accent />
          <DistributionMetric icon={CircleDot} label="Waiting" value={waiting} />
          <DistributionMetric icon={ShieldCheck} label="Trusted" value={trusted} />
        </div>
        {!reachable && !workers ? (
          <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-5 text-sm text-destructive">Can't reach the coordinator. Check the API and the `NEXT_PUBLIC_COORDINATOR_URL` setting.</div>
        ) : !workers ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : workers.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center"><Cpu className="mx-auto mb-3 text-muted-foreground" /><p className="text-sm font-medium">No volunteers have requested work yet</p><p className="mt-1 text-sm text-muted-foreground">A device appears here once a contribution is started from the volunteer panel.</p></div>
        ) : (
          <ul className="grid gap-2">
            {workers.map((w) => (
              <li key={w.id} className="flex flex-col justify-between gap-3 rounded-xl border bg-background/55 p-3 text-sm sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", w.busy ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}><Cpu size={17} /></span>
                  <div className="min-w-0">
                    <span className="truncate font-mono text-xs">{short(w.id)}</span>
                    <p className="text-xs text-muted-foreground">{deviceName(w.deviceClass)} · reputation {(w.reputation * 100).toFixed(0)}%</p>
                  </div>
                  {w.flagged && <Badge variant="destructive">flag ×{w.caught}</Badge>}
                  {w.trusted && !w.flagged && <Badge variant="outline">trusted</Badge>}
                </div>
                <div className="flex items-center gap-3">
                  <WorkerStatus w={w} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DistributionMetric({ icon: Icon, label, value, accent = false }: { icon: typeof Users; label: string; value: number; accent?: boolean }) {
  return <div className={cn("rounded-xl border p-3", accent && "border-primary/20 bg-primary/5")}><Icon size={16} className={accent ? "text-primary" : "text-muted-foreground"} /><div className="mt-3 text-xl font-semibold tabular-nums">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div>;
}

function deviceName(device: string) {
  return ({ desktop: "Desktop", mobile: "Mobile", tablet: "Tablet", node: "Node" } as Record<string, string>)[device] ?? "Device";
}

function WorkerStatus({ w }: { w: Worker }) {
  let label: string;
  let cls: string;
  if (w.doing) {
    label = w.doing.spot ? "Spot-check" : `${w.doing.module ?? "Task"} · ${w.doing.task ?? ""}`;
    cls = "bg-primary/10 text-primary";
  } else if (!w.available) {
    label = "Paused";
    cls = "bg-amber-500/10 text-amber-600";
  } else {
    label = "Waiting for work";
    cls = "bg-muted text-muted-foreground";
  }
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", cls)}>{label}</span>;
}
