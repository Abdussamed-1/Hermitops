"use client";
import { useEffect, useState } from "react";
import { api, coordinatorUrl, type AgentInfo, type BuyStep, type DemoInfo, type ExampleSummary, type Plan, type Quote } from "@/lib/api";
import { hermitPay } from "@/lib/pay";
import { connectPhantom } from "@/lib/phantom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DagGraph, type Dag } from "@/components/DagGraph";
import { StepsTimeline } from "@/components/StepsTimeline";
import { JobView } from "@/components/JobView";
import { WorkersPanel } from "@/components/WorkersPanel";
import { useOperatorContext } from "@/components/OperatorGate";
import { usdc, cn } from "@/lib/utils";
import { BriefcaseBusiness, ScanSearch, Sparkles, Workflow } from "lucide-react";

const SCHEDULERS = ["fifo", "fastest", "reputation"];
const VERIFIERS = ["adaptive", "fixed2", "fixed3", "accept_first"];
type Mode = "ready" | "agent";

export default function ConsolePage() {
  const { operator, getToken } = useOperatorContext();
  const [mode, setMode] = useState<Mode>("ready");

  // Ortak
  const [scheduler, setScheduler] = useState("reputation");
  const [verifier, setVerifier] = useState("adaptive");
  const [budget, setBudget] = useState("0.5");
  const [steps, setSteps] = useState<BuyStep[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  const [agentInfo, setAgentInfo] = useState<AgentInfo | null>(null);

  // Hazır iş akışı
  const [examples, setExamples] = useState<ExampleSummary[]>([]);
  const [name, setName] = useState("");
  const [dag, setDag] = useState<unknown>(null);
  const [quote, setQuote] = useState<Quote | null>(null);

  // Akıllı plan
  const [prompt, setPrompt] = useState("blur three images, multiply a matrix, summarize the results");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planning, setPlanning] = useState(false);

  useEffect(() => {
    api.examples().then((e) => { setExamples(e); if (e[0]) setName(e[0].name); }).catch((err) => setError(err.message));
    api.demoInfo().then(setDemo).catch(() => {});
    api.agent.info().then(setAgentInfo).catch(() => {});
  }, []);

  useEffect(() => {
    if (!name) return;
    setQuote(null); setDag(null);
    api.example(name).then(setDag).catch((err) => setError(err.message));
  }, [name]);

  function reset() { setSteps([]); setError(null); setJobId(null); }
  const readyQuery = () => `?${new URLSearchParams({ scheduler, verifier }).toString()}`;

  // ---- Hazır iş akışı ----
  async function getQuote() {
    if (!dag) return;
    setError(null);
    try { setQuote((await api.quote(dag, readyQuery())).quote); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  async function readyPayPhantom() {
    if (!dag) return;
    reset(); setPending(true);
    const collected: BuyStep[] = [];
    try {
      const { provider, address } = await connectPhantom();
      const out = await hermitPay({
        provider, address, maxAtomic: BigInt(Math.round(Number(budget) * 1e6)),
        url: coordinatorUrl(`/jobs${readyQuery()}`), body: JSON.stringify(dag),
        onStep: (s) => { collected.push(s); setSteps([...collected]); },
      });
      if (out.ok && out.jobId) setJobId(out.jobId); else setError(out.error ?? `durum ${out.status}`);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPending(false); }
  }
  async function readyPayServer() {
    if (!dag) return;
    reset(); setPending(true);
    try {
      const res = await api.demoBuy(dag, `${readyQuery()}&maxUsdc=${Number(budget)}`);
      setSteps(res.steps ?? []);
      if (res.ok && res.jobId) setJobId(res.jobId); else setError(res.error ?? `durum ${res.status}`);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPending(false); }
  }

  // ---- Akıllı plan ----
  async function makePlan() {
    setError(null); setPlan(null); reset(); setPlanning(true);
    try {
      const token = await getToken();
      setPlan(await api.agent.plan({ prompt, maxUsdc: Number(budget), verifier }, token));
    }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPlanning(false); }
  }
  const planQuery = (p: Plan) => `?${new URLSearchParams({ ...p.options, source: "agent" }).toString()}`;
  async function planPayPhantom() {
    if (!plan) return;
    reset(); setPending(true);
    const collected: BuyStep[] = [];
    try {
      const { provider, address } = await connectPhantom();
      const out = await hermitPay({
        provider, address, maxAtomic: BigInt(plan.maxAtomic),
        url: coordinatorUrl(`/jobs${planQuery(plan)}`), body: JSON.stringify(plan.dag),
        onStep: (s) => { collected.push(s); setSteps([...collected]); },
      });
      if (out.ok && out.jobId) setJobId(out.jobId); else setError(out.error ?? `durum ${out.status}`);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPending(false); }
  }
  async function planApproveServer() {
    if (!plan) return;
    reset(); setPending(true);
    try {
      const out = await api.agent.approve(plan.planId);
      if (out.jobId) setJobId(out.jobId); else setError("Approval did not return the expected job.");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPending(false); }
  }

  const activeDag = mode === "ready" ? (dag as Dag | null) : (plan ? (plan.dag as unknown as Dag) : null);
  const overBudget = quote != null && quote.capAtomic > Math.round(Number(budget) * 1e6);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="eyebrow"><Workflow /> Operator console</span>
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Create, pay, and dispatch jobs</h1>
        <p className="max-w-3xl text-muted-foreground">
          Pick a ready-made workflow or describe one in natural language and let the agent build the graph.
          See the quote, pay with Phantom; cheater detection and payment/refund settle on-chain.
          {operator && <span className="ml-1 text-xs">· {operator.display_name ?? operator.email ?? "operator"}{operator.role === "admin" ? " (admin)" : ""}</span>}
        </p>
      </div>

      {/* Mod seçici: iki ayrı sayfa yerine tek konsolda iki giriş yolu. */}
      <div className="inline-flex rounded-xl border bg-card/50 p-1">
        <ModeTab active={mode === "ready"} onClick={() => setMode("ready")} icon={BriefcaseBusiness} label="Ready workflow" />
        <ModeTab active={mode === "agent"} onClick={() => setMode("agent")} icon={Sparkles} label="Smart plan"
          hint={agentInfo ? (agentInfo.llm ? "LLM" : "rule-based") : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{mode === "ready" ? "Workflow" : "Task"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {mode === "ready" ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Example DAG">
                    <Select value={name} onChange={(e) => setName(e.target.value)}>
                      {examples.map((ex) => (<option key={ex.name} value={ex.name}>{ex.name} ({ex.tasks} tasks)</option>))}
                    </Select>
                  </Field>
                  <Field label="Budget (USDC)"><Input type="number" min="0.001" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
                  <Field label="Scheduler">
                    <Select value={scheduler} onChange={(e) => setScheduler(e.target.value)}>
                      {SCHEDULERS.map((s) => (<option key={s} value={s}>{s}</option>))}
                    </Select>
                  </Field>
                  <Field label="Verifier">
                    <Select value={verifier} onChange={(e) => setVerifier(e.target.value)}>
                      {VERIFIERS.map((v) => (<option key={v} value={v}>{v}</option>))}
                    </Select>
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={getQuote} disabled={!dag || pending}>Get quote</Button>
                  <Button onClick={readyPayPhantom} disabled={!dag || pending}>Pay with Phantom</Button>
                  {demo?.buyerAvailable && <Button variant="secondary" onClick={readyPayServer} disabled={!dag || pending}>Pay & submit (server)</Button>}
                </div>
                {quote && (
                  <div className="rounded-md border p-3">
                    <div className="text-2xl font-semibold tabular-nums">{usdc(quote.capAtomic)}</div>
                    <div className="text-xs text-muted-foreground">cap (actual is usually lower; the difference is refunded)</div>
                    {overBudget && <div className="mt-1 text-xs text-destructive">Cap exceeds budget — set budget to at least {usdc(quote.capAtomic)}.</div>}
                  </div>
                )}
              </>
            ) : (
              <>
                <Field label="Natural-language task">
                  <textarea
                    className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={prompt} onChange={(e) => setPrompt(e.target.value)} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Budget (USDC)"><Input type="number" min="0.001" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
                  <Field label="Verifier">
                    <Select value={verifier} onChange={(e) => setVerifier(e.target.value)}>
                      {VERIFIERS.map((v) => (<option key={v} value={v}>{v}</option>))}
                    </Select>
                  </Field>
                </div>
                <Button onClick={makePlan} disabled={planning || !prompt.trim()}>{planning ? "Planning…" : "Create plan"}</Button>
                {plan && (
                  <div className="space-y-2 rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{plan.dag.tasks.length}-task workflow</span>
                      <Badge variant={plan.withinBudget ? "success" : "destructive"}>cap {usdc(plan.quote.capAtomic)}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{plan.explanation}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button size="sm" onClick={planPayPhantom} disabled={pending || !plan.withinBudget}>Pay with Phantom</Button>
                      {agentInfo?.buyerAvailable && <Button size="sm" variant="secondary" onClick={planApproveServer} disabled={pending || !plan.withinBudget}>Approve (server)</Button>}
                    </div>
                  </div>
                )}
              </>
            )}
            {error && !steps.length && <p className="text-sm text-destructive">{error}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Graph</CardTitle></CardHeader>
          <CardContent><DagGraph dag={activeDag} /></CardContent>
        </Card>
      </div>

      {(steps.length > 0 || pending) && (
        <Card>
          <CardHeader><CardTitle>Payment flow</CardTitle></CardHeader>
          <CardContent><StepsTimeline steps={steps} pending={pending} error={error} /></CardContent>
        </Card>
      )}

      <WorkersPanel />
      {jobId && <JobView jobId={jobId} />}
    </div>
  );
}

function ModeTab({ active, onClick, icon: Icon, label, hint }: { active: boolean; onClick: () => void; icon: typeof ScanSearch; label: string; hint?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition", active ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
      <Icon size={16} /> {label}
      {hint && <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-primary-foreground/20" : "bg-muted")}>{hint}</span>}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
