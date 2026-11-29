import { randomUUID } from "node:crypto";
import type { Db, Row } from "./db/db.ts";
import type { LlmFn } from "./agent/planner.ts";
import { score } from "./reputation.ts";

export interface AdmissionStandards {
  minVerifiedTasks: number;
  minCorrectEvents: number;
  minReputation: number;
  minTenureDays: number;
  maxFailures: number;
  walletRequired: boolean;
}

export interface AdmissionMetrics {
  workers: number;
  verifiedTasks: number;
  correctEvents: number;
  failures: number;
  reputation: number;
  alpha: number;
  beta: number;
  tenureDays: number;
  walletConnected: boolean;
}

export interface AdmissionCriterion {
  key: string;
  label: string;
  current: number | boolean;
  required: number | boolean;
  passed: boolean;
}

export interface AdmissionProfile {
  standards: AdmissionStandards;
  metrics: AdmissionMetrics;
  criteria: AdmissionCriterion[];
  eligible: boolean;
  application: null | {
    id: string;
    status: string;
    motivation: string;
    review: Record<string, unknown> | null;
    createdAt: number;
    reviewedAt: number | null;
  };
}

const num = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export function admissionStandards(env: NodeJS.ProcessEnv = process.env): AdmissionStandards {
  return {
    minVerifiedTasks: num(env.OPERATOR_MIN_VERIFIED_TASKS, 25),
    minCorrectEvents: num(env.OPERATOR_MIN_CORRECT_EVENTS, 10),
    minReputation: num(env.OPERATOR_MIN_REPUTATION, 0.95),
    minTenureDays: num(env.OPERATOR_MIN_TENURE_DAYS, 7),
    maxFailures: num(env.OPERATOR_MAX_FAILURES, 0),
    walletRequired: env.OPERATOR_WALLET_REQUIRED !== "0",
  };
}

function parseJsonObject(text: string): Record<string, unknown> {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const source = fenced?.[1] ?? text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("LLM review did not return JSON");
  const value = JSON.parse(source.slice(start, end + 1)) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("LLM review must be an object");
  return value as Record<string, unknown>;
}

export class OperatorAdmissions {
  private readonly db: Db;
  private readonly llm: LlmFn | null;
  private readonly standards: AdmissionStandards;
  private readonly activate: ((clerkUserId: string, email: string | null, displayName: string) => Promise<boolean>) | null;

  constructor(
    db: Db,
    llm: LlmFn | null,
    standards: AdmissionStandards = admissionStandards(),
    activate: ((clerkUserId: string, email: string | null, displayName: string) => Promise<boolean>) | null = null,
  ) {
    this.db = db;
    this.llm = llm;
    this.standards = standards;
    this.activate = activate;
  }

  profile(clerkUserId: string): AdmissionProfile {
    const aggregate = this.db.all(
      `SELECT COUNT(*) AS workers, COALESCE(SUM(alpha), 0) AS alpha, COALESCE(SUM(beta), 0) AS beta,
              MIN(first_seen) AS first_seen,
              MAX(CASE WHEN wallet IS NOT NULL AND wallet <> '' THEN 1 ELSE 0 END) AS wallet
       FROM workers WHERE clerk_user_id = ?`,
      clerkUserId,
    )[0] ?? {};
    const evidence = this.db.all(
      `SELECT
          COALESCE(SUM(CASE WHEN r.paid = 1 THEN 1 ELSE 0 END), 0) AS verified,
          COALESCE(SUM(CASE WHEN e.kind IN ('match','spot_pass') THEN 1 ELSE 0 END), 0) AS correct,
          COALESCE(SUM(CASE WHEN e.kind IN ('mismatch','spot_fail') THEN 1 ELSE 0 END), 0) AS failures
       FROM workers w
       LEFT JOIN replicas r ON r.worker_id = w.id
       LEFT JOIN rep_events e ON e.worker_id = w.id AND e.replica_id = r.id
       WHERE w.clerk_user_id = ?`,
      clerkUserId,
    )[0] ?? {};
    const alpha = Number(aggregate.alpha ?? 0);
    const beta = Number(aggregate.beta ?? 0);
    const firstSeen = Number(aggregate.first_seen ?? Date.now());
    const metrics: AdmissionMetrics = {
      workers: Number(aggregate.workers ?? 0),
      verifiedTasks: Number(evidence.verified ?? 0),
      correctEvents: Number(evidence.correct ?? 0),
      failures: Number(evidence.failures ?? 0),
      reputation: score(alpha, beta),
      alpha,
      beta,
      tenureDays: Math.max(0, (Date.now() - firstSeen) / 86_400_000),
      walletConnected: Number(aggregate.wallet ?? 0) > 0,
    };
    const standards = this.standards;
    const criteria: AdmissionCriterion[] = [
      { key: "verifiedTasks", label: "Verified tasks", current: metrics.verifiedTasks, required: standards.minVerifiedTasks, passed: metrics.verifiedTasks >= standards.minVerifiedTasks },
      { key: "correctEvents", label: "Positive verification events", current: metrics.correctEvents, required: standards.minCorrectEvents, passed: metrics.correctEvents >= standards.minCorrectEvents },
      { key: "reputation", label: "Reputation score", current: metrics.reputation, required: standards.minReputation, passed: metrics.reputation >= standards.minReputation },
      { key: "tenureDays", label: "Network tenure (days)", current: metrics.tenureDays, required: standards.minTenureDays, passed: metrics.tenureDays >= standards.minTenureDays },
      { key: "failures", label: "Failed checks (maximum)", current: metrics.failures, required: standards.maxFailures, passed: metrics.failures <= standards.maxFailures },
      { key: "walletConnected", label: "Payment wallet connected", current: metrics.walletConnected, required: standards.walletRequired, passed: !standards.walletRequired || metrics.walletConnected },
    ];
    const row = this.db.all("SELECT * FROM operator_applications WHERE clerk_user_id = ?", clerkUserId)[0];
    return {
      standards,
      metrics,
      criteria,
      eligible: metrics.workers > 0 && criteria.every((item) => item.passed),
      application: row ? this.applicationFromRow(row) : null,
    };
  }

  async apply(clerkUserId: string, email: string | null, motivation: string, displayName: string): Promise<AdmissionProfile> {
    const cleanMotivation = motivation.trim().slice(0, 1200);
    const cleanName = displayName.trim().slice(0, 100);
    if (cleanMotivation.length < 40) throw new Error("Tell us in at least 40 characters why you want to become an operator.");
    const before = this.profile(clerkUserId);
    if (before.metrics.workers === 0) throw new Error("No worker owned by this account was found. Connect your worker once, then apply.");

    let status = before.eligible ? "qualified_pending_review" : "not_eligible";
    let review: Record<string, unknown> = {
      approve: false,
      reason: before.eligible ? "LLM review is waiting." : "The public eligibility standards are not met yet.",
      source: "deterministic",
    };
    if (before.eligible && this.llm) {
      review = await this.review(before.metrics, before.standards, cleanMotivation);
      status = review.approve === true ? "approved" : "review_not_approved";
    }
    if (status === "approved") {
      const activated = await (this.activate
        ? this.activate(clerkUserId, email, cleanName)
        : this.promote(clerkUserId, email, cleanName));
      status = activated ? "approved" : "qualified_pending_activation";
    }

    const now = Date.now();
    const existing = this.db.all("SELECT id, created_at FROM operator_applications WHERE clerk_user_id = ?", clerkUserId)[0];
    const id = String(existing?.id ?? `oa_${randomUUID().slice(0, 12)}`);
    const createdAt = Number(existing?.created_at ?? now);
    this.db.run(
      `INSERT INTO operator_applications (id, clerk_user_id, status, motivation, display_name, metrics_json, review_json, created_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(clerk_user_id) DO UPDATE SET
         status=excluded.status, motivation=excluded.motivation, display_name=excluded.display_name,
         metrics_json=excluded.metrics_json, review_json=excluded.review_json, reviewed_at=excluded.reviewed_at`,
      id, clerkUserId, status, cleanMotivation, cleanName || null,
      JSON.stringify(before.metrics), JSON.stringify(review), createdAt, now,
    );
    this.db.log("info", "operator_application_reviewed", { clerkUserId, status, metrics: before.metrics });
    return this.profile(clerkUserId);
  }

  private applicationFromRow(row: Row): NonNullable<AdmissionProfile["application"]> {
    let review: Record<string, unknown> | null = null;
    try { review = row.review_json ? JSON.parse(String(row.review_json)) as Record<string, unknown> : null; } catch { /* eski bozuk kayıt */ }
    return {
      id: String(row.id), status: String(row.status), motivation: String(row.motivation ?? ""), review,
      createdAt: Number(row.created_at), reviewedAt: row.reviewed_at == null ? null : Number(row.reviewed_at),
    };
  }

  private async review(metrics: AdmissionMetrics, standards: AdmissionStandards, motivation: string): Promise<Record<string, unknown>> {
    const system = [
      "You review operator applications for a distributed compute network.",
      "Objective standards have already passed. Evaluate only operational responsibility, security awareness, and motivation.",
      "Do not infer protected traits. Return JSON only: {approve:boolean, confidence:number, reason:string, strengths:string[], risks:string[]}.",
    ].join(" ");
    const raw = await this.llm!(system, JSON.stringify({ metrics, standards, motivation }));
    const review = parseJsonObject(raw);
    if (typeof review.approve !== "boolean" || typeof review.reason !== "string") throw new Error("LLM review returned an invalid decision");
    return { ...review, reason: String(review.reason).slice(0, 600), source: "llm" };
  }

  private async promote(clerkUserId: string, email: string | null, displayName: string): Promise<boolean> {
    const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!url || !key) return false;
    const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
    const lookup = await fetch(`${url}/rest/v1/operators?select=id,role&clerk_user_id=eq.${encodeURIComponent(clerkUserId)}&limit=1`, {
      headers,
      signal: AbortSignal.timeout(8_000),
    });
    if (!lookup.ok) throw new Error(`Operator lookup failed (Supabase ${lookup.status})`);
    const existing = (await lookup.json()) as unknown[];
    const response = existing.length > 0
      ? await fetch(`${url}/rest/v1/operators?clerk_user_id=eq.${encodeURIComponent(clerkUserId)}`, {
          method: "PATCH",
          headers: { ...headers, prefer: "return=minimal" },
          body: JSON.stringify({ email, display_name: displayName || null, active: true }),
          signal: AbortSignal.timeout(8_000),
        })
      : await fetch(`${url}/rest/v1/operators`, {
          method: "POST",
          headers: { ...headers, prefer: "return=minimal" },
          body: JSON.stringify({
            clerk_user_id: clerkUserId,
            email,
            display_name: displayName || null,
            role: "operator",
            active: true,
            created_by: clerkUserId,
          }),
          signal: AbortSignal.timeout(8_000),
        });
    if (!response.ok) throw new Error(`Operator activation failed (Supabase ${response.status})`);
    return true;
  }
}

