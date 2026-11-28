"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Cpu, Radio, Server, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const nodes = [
  { left: "14%", top: "24%", delay: 0 },
  { left: "78%", top: "18%", delay: 0.35 },
  { left: "86%", top: "66%", delay: 0.7 },
  { left: "18%", top: "72%", delay: 1.05 },
];

export function ComputeNetwork({ running, connected, done }: { running: boolean; connected: boolean; done: number }) {
  const reduced = useReducedMotion();
  const active = running && connected;

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#07110f] p-5 text-white shadow-[0_30px_90px_rgba(2,12,10,.28)] sm:p-6">
      <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300"><Sparkles size={14} /> Canlı ağ</div>
          <p className="mt-2 text-sm text-white/55">Tarayıcı tabanlı işlem katmanı</p>
        </div>
        <div className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", active ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300" : running ? "border-amber-300/25 bg-amber-300/10 text-amber-200" : "border-white/10 bg-white/5 text-white/45")}>
          {active ? "İş talep ediyor" : running ? "Bağlanıyor" : "Beklemede"}
        </div>
      </div>

      <div className="relative mt-3 h-64 sm:h-72">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 280" aria-hidden>
          {[[200, 140, 56, 67], [200, 140, 328, 50], [200, 140, 350, 205], [200, 140, 72, 220]].map((line, index) => (
            <motion.line
              key={index}
              x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]}
              stroke={active ? "rgba(52,211,153,.48)" : "rgba(255,255,255,.1)"}
              strokeWidth="1"
              strokeDasharray="5 8"
              animate={active && !reduced ? { strokeDashoffset: [0, -26] } : undefined}
              transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
            />
          ))}
        </svg>

        {nodes.map((node, index) => (
          <motion.div
            key={index}
            className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border border-white/10 bg-white/[.06] text-white/55 backdrop-blur"
            style={{ left: node.left, top: node.top }}
            animate={active && !reduced ? { y: [0, -5, 0], borderColor: ["rgba(255,255,255,.1)", "rgba(52,211,153,.42)", "rgba(255,255,255,.1)"] } : undefined}
            transition={{ duration: 3, repeat: Infinity, delay: node.delay }}
          >
            {index % 2 ? <Cpu size={17} /> : <Server size={17} />}
          </motion.div>
        ))}

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {active && !reduced && <motion.div className="absolute inset-0 rounded-full bg-emerald-400/25" animate={{ scale: [1, 1.75], opacity: [.55, 0] }} transition={{ duration: 2, repeat: Infinity }} />}
          <motion.div
            className={cn("relative flex h-24 w-24 items-center justify-center rounded-full border shadow-2xl", active ? "border-emerald-300/40 bg-emerald-400 text-[#04110d] shadow-emerald-400/25" : "border-white/10 bg-white/10 text-white/65")}
            animate={active && !reduced ? { scale: [1, 1.04, 1] } : undefined}
            transition={{ duration: 2.4, repeat: Infinity }}
          >
            {active ? <Zap size={28} fill="currentColor" /> : <Radio size={27} />}
          </motion.div>
        </div>
      </div>

      <div className="relative grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[.04] py-3 text-center">
        <NetworkStat label="Protokol" value="WASM" />
        <NetworkStat label="Doğrulanan" value={String(done)} />
        <NetworkStat label="Gecikme" value={connected ? "Canlı" : "—"} active={connected} />
      </div>
    </div>
  );
}

function NetworkStat({ label, value, active = false }: { label: string; value: string; active?: boolean }) {
  return <div><div className="text-xs uppercase tracking-wider text-white/35">{label}</div><div className={cn("mt-1 text-sm font-semibold", active && "text-emerald-300")}>{value}</div></div>;
}

export function ConnectionRail({ connected, running }: { connected: boolean; running: boolean }) {
  const steps = [
    { label: "Kimlik", done: running },
    { label: "WebSocket", done: connected },
    { label: "İş talebi", done: connected },
    { label: "Görev", done: false },
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-4">
      {steps.map((step, index) => (
        <div key={step.label} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm", step.done ? "border-primary/20 bg-primary/5 text-foreground" : "bg-muted/20 text-muted-foreground")}>
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold", step.done ? "bg-primary text-primary-foreground" : "bg-muted")}>{step.done ? <Check size={13} /> : index + 1}</span>
          {step.label}
        </div>
      ))}
    </div>
  );
}
