"use client";
// Phantom + x402 alıcı ödemesi (eski coordinator/web/pay-entry.js'in TS portu).
// Sunucu imzalayandan bağımsızdır: yalnızca PAYMENT-SIGNATURE başlığını okur. Bu modül o başlığı
// Phantom imzasıyla üretir. ExactSvmScheme ödeme yükünü kurarken Devnet RPC'ye erişir; tarayıcıdan
// doğrudan public RPC CORS/rate-limit'e takıldığı için coordinator'ın same-origin /solana-rpc vekilini
// kullanırız.
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactSvmScheme } from "@x402/svm/exact/client";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { PublicKey, VersionedTransaction, VersionedMessage } from "@solana/web3.js";
import { coordinatorUrl } from "@/lib/api";

const SOLANA_DEVNET = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
const DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

function associatedUsdcAddress(owner: string): string {
  const [ata] = PublicKey.findProgramAddressSync(
    [new PublicKey(owner).toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), new PublicKey(DEVNET_USDC_MINT).toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  return ata.toBase58();
}

async function tokenBalanceAtomic(rpcUrl: string, owner: string): Promise<bigint | null> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getAccountInfo",
      params: [associatedUsdcAddress(owner), { encoding: "jsonParsed", commitment: "confirmed" }],
    }),
  });
  if (!response.ok) throw new Error(`Could not check Devnet USDC account (RPC ${response.status}).`);
  const body = (await response.json()) as {
    result?: { value?: { data?: { parsed?: { info?: { tokenAmount?: { amount?: string } } } } } | null };
    error?: { message?: string };
  };
  if (body.error) throw new Error(body.error.message ?? "Could not check Devnet USDC account.");
  const amount = body.result?.value?.data?.parsed?.info?.tokenAmount?.amount;
  return typeof amount === "string" ? BigInt(amount) : null;
}

async function assertPaymentAccounts(rpcUrl: string, payer: string, payTo: string, required: bigint): Promise<void> {
  // Proxy fallback istekleri sıraya aldığı için burada paralel okuma güvenlidir.
  const [payerBalance, receiverBalance] = await Promise.all([
    tokenBalanceAtomic(rpcUrl, payer),
    tokenBalanceAtomic(rpcUrl, payTo),
  ]);
  if (receiverBalance === null) {
    throw new Error("The platform's Devnet USDC receiver account was not found. The coordinator configuration needs fixing.");
  }
  if (payerBalance === null) {
    throw new Error("No Devnet USDC token account found in your Phantom wallet. Add Devnet USDC to this address and try again.");
  }
  if (payerBalance < required) {
    const have = Number(payerBalance) / 1e6;
    const need = Number(required) / 1e6;
    throw new Error(`Insufficient Phantom Devnet USDC balance: have ${have.toLocaleString("en-US", { minimumFractionDigits: 6 })} USDC, need ${need.toLocaleString("en-US", { minimumFractionDigits: 6 })} USDC.`);
  }
}

// Yalnızca Devnet + Devnet USDC + en fazla bütçe (atomik USDC). Jenerik imza, x402'nin
// PaymentPolicy tipine uyumludur (payments/x402-proto/src/config.ts ile aynı desen).
function devnetPolicyWithMax(maxAtomic: bigint) {
  return <R extends { network: string; asset: string; amount: string }>(_v: number, reqs: R[]): R[] =>
    reqs.filter((r) => r.network === SOLANA_DEVNET && r.asset === DEVNET_USDC_MINT && BigInt(r.amount) <= maxAtomic);
}

export interface PhantomProvider {
  signTransaction(tx: VersionedTransaction): Promise<VersionedTransaction>;
  connect(): Promise<{ publicKey: { toString(): string } }>;
  isPhantom?: boolean;
}

export interface BuyStep {
  t: number;
  kind: "request" | "payment_required" | "preparing" | "signing" | "signed" | "settling" | "settled" | "rejected";
  detail: Record<string, unknown>;
}

export interface PayResult {
  ok: boolean;
  jobId?: string;
  status?: number;
  payment?: { transaction?: string; payer?: string };
  error?: string;
}

// Phantom'u x402 SVM imzalayanına uyarlar (co-signer; ücreti/zinciri facilitator yönetir). x402'nin
// markalı Address tipiyle tam örtüşmediğinden kurucuya aktarırken yapı olarak uyumlu şekilde geçilir.
function phantomSigner(provider: PhantomProvider, address: string, onSigning: () => void, onSigned: () => void) {
  return {
    address,
    async signTransactions(transactions: { messageBytes: Uint8Array }[]) {
      const results: Record<string, Uint8Array>[] = [];
      for (const tx of transactions) {
        onSigning();
        const message = VersionedMessage.deserialize(tx.messageBytes);
        const vtx = new VersionedTransaction(message);
        const signed = await provider.signTransaction(vtx);
        const msg = signed.message as unknown as {
          staticAccountKeys?: { toBase58(): string }[];
          getAccountKeys?: () => { staticAccountKeys: { toBase58(): string }[] };
        };
        const keys = (msg.staticAccountKeys ?? msg.getAccountKeys?.().staticAccountKeys ?? []).map((k) => k.toBase58());
        const idx = keys.indexOf(address);
        const sig = signed.signatures[idx >= 0 ? idx : 0];
        if (!sig || sig.length !== 64) throw new Error("Could not get Phantom signature (expected 64 bytes).");
        results.push({ [address]: sig });
        onSigned();
      }
      return results;
    },
  };
}

export interface HermitPayArgs {
  provider: PhantomProvider;
  address: string;
  maxAtomic: bigint;
  url: string;
  body: string;
  onStep?: (s: BuyStep) => void;
}

type SchemeSigner = ConstructorParameters<typeof ExactSvmScheme>[0];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** RPC'deki kısa süreli ağ/rate-limit hatalarında ödeme oluşturmadan önce güvenle tekrar dener. */
function resilientSvmScheme(signer: SchemeSigner, rpcUrl: string, onPreparing: (attempt: number) => void): ExactSvmScheme {
  const scheme = new ExactSvmScheme(signer, { rpcUrl });
  const create = scheme.createPaymentPayload.bind(scheme);
  scheme.createPaymentPayload = async (...args: Parameters<typeof create>) => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= 3; attempt++) {
      onPreparing(attempt);
      try {
        return await create(...args);
      } catch (error) {
        lastError = error;
        const message = String(error instanceof Error ? error.message : error);
        const transient = /failed to fetch|fetch failed|HTTP error \((?:429|5\d\d)\)|Solana error #8100002/i.test(message);
        if (!transient || attempt === 3) throw error;
        await sleep(400 * attempt);
      }
    }
    throw lastError;
  };
  return scheme;
}

/** Seçili DAG'i x402 ile satın alır: 402 → Phantom imzalar → tekrar gönderir → 201. */
export async function hermitPay({ provider, address, maxAtomic, url, body, onStep }: HermitPayArgs): Promise<PayResult> {
  const step = (kind: BuyStep["kind"], detail: Record<string, unknown>) => {
    try {
      onStep?.({ t: Date.now(), kind, detail });
    } catch {
      /* panel yoksa yok say */
    }
  };
  const rpcUrl = typeof location !== "undefined"
    ? new URL(coordinatorUrl("/solana-rpc"), location.href).href
    : "https://api.devnet.solana.com";
  let signedRecorded = false;
  const signer = phantomSigner(
    provider,
    address,
    () => step("signing", { wallet: "Phantom" }),
    () => {
      signedRecorded = true;
      step("signed", { wallet: "Phantom" });
    },
  ) as unknown as SchemeSigner;
  const client = new x402Client()
    .register("solana:*", resilientSvmScheme(signer, rpcUrl, (attempt) => step("preparing", { attempt, maxAttempts: 3 })))
    .registerPolicy(devnetPolicyWithMax(maxAtomic));

  // Closure içinde atandığından nesne kutusunda tutulur (CFA'nın tipi daraltmaması için).
  const box: { required: { amountAtomic: number; payTo: string } | null } = { required: null };
  const recording: typeof fetch = async (input, init) => {
    const r = new Request(input, init);
    const signed = r.headers.has("payment-signature") || r.headers.has("x-payment");
    if (signed) {
      if (!signedRecorded) {
        signedRecorded = true;
        step("signed", { wallet: "Phantom" });
      }
      step("settling", { header: "PAYMENT-SIGNATURE" });
    } else {
      step("request", { method: r.method, path: new URL(r.url).pathname });
    }
    const res = await fetch(r);
    if (res.status === 402) {
      let requirement: { amount: string; payTo: string } | undefined;
      try {
        requirement = decodePaymentRequiredHeader(res.headers.get("payment-required") ?? "")?.accepts?.[0] as
          | { amount: string; payTo: string }
          | undefined;
      } catch {
        /* başlık yoksa boş geç */
      }
      if (requirement) {
        box.required = { amountAtomic: Number(requirement.amount), payTo: requirement.payTo };
      }
      step(signed ? "rejected" : "payment_required", box.required ? { ...box.required } : {});
      if (requirement && !signed) {
        await assertPaymentAccounts(rpcUrl, address, requirement.payTo, BigInt(requirement.amount));
      }
    }
    return res;
  };

  const payFetch = wrapFetchWithPayment(recording, client);
  let res: Response;
  try {
    res = await payFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e);
    const encodedSolanaDetail = msg.match(/'([A-Za-z0-9+/=]{20,})'/)?.[1];
    let solanaDetail = "";
    if (encodedSolanaDetail) {
      try {
        solanaDetail = decodeURIComponent(atob(encodedSolanaDetail));
      } catch {
        /* SDK ayrıntısı okunamıyorsa asıl hata mesajıyla devam et. */
      }
    }
    const rpcGatewayError = /Solana error #8100002/i.test(msg)
      && /(?:statusCode|code)=(?:429|5\d\d)|Bad Gateway/i.test(solanaDetail);
    const fmt = (atomic: number) => (atomic / 1e6).toLocaleString("en-US", { minimumFractionDigits: 6 });
    if (/create payment payload.*(?:404|not found)/i.test(msg) || /HTTP error \(404\)/i.test(msg)) {
      throw new Error(
        "Payment RPC proxy not found. The coordinator may be running an old version; restart the coordinator and try again.",
      );
    }
    if (rpcGatewayError || /create payment payload.*(?:502|failed to fetch|fetch failed)/i.test(msg) || /HTTP error \(502\)/i.test(msg)) {
      throw new Error(
        "The Solana Devnet RPC gateway did not respond after 3 automatic attempts. Wait a few seconds and try again.",
      );
    }
    if (/create payment payload.*429|HTTP error \(429\)|Too Many Requests/i.test(msg)) {
      throw new Error("The Solana Devnet RPC hit its rate limit. The coordinator retried automatically; wait a few seconds and try again.");
    }
    if (/filtered out by policies/i.test(msg)) {
      const required = box.required;
      if (required && required.amountAtomic > Number(maxAtomic)) {
        throw new Error(
          `The required amount ${fmt(required.amountAtomic)} USDC exceeds your budget (${fmt(Number(maxAtomic))} USDC). Set the budget to at least ${fmt(required.amountAtomic)} USDC and try again.`,
        );
      }
      throw new Error("Payment requirements were filtered out by the client policy (Devnet USDC only, max budget). Check the budget and that the network is Devnet.");
    }
    throw e;
  }

  const out = (await res.json().catch(() => ({}))) as { jobId?: string; error?: string; payment?: { transaction?: string; payer?: string } };
  if (res.status === 201) {
    step("settled", { jobId: out.jobId, transaction: out.payment?.transaction, payer: out.payment?.payer });
    return { ok: true, jobId: out.jobId, payment: out.payment };
  }
  const rawError = out.error ?? `status ${res.status}`;
  const error = /invalid_exact_svm_transaction_simulation_failed/i.test(rawError)
    ? "Solana transaction simulation failed. Check that your Devnet USDC account and balance are sufficient, then create a new payment request."
    : rawError;
  return { ok: false, status: res.status, error };
}
