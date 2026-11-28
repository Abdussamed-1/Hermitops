// Platform adresinin Devnet USDC token hesabını (ATA) açar; faucet'e gerek kalmaz.
// Ücret ve kirayı platform adresindeki SOL öder. Hesap zaten varsa hiçbir şey değiştirmez (idempotent).
// Kullanım (repo kökünden): node payments/x402-proto/src/create-platform-ata.ts
import { readFileSync } from "node:fs";
import { base58 } from "@scure/base";
import {
  address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc,
  createTransactionMessage, getBase64EncodedWireTransaction, getSignatureFromTransaction, pipe,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from "@solana/kit";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";

const DEVNET_USDC = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

const env: Record<string, string> = {};
for (const line of readFileSync(new URL("../.env", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
if (!env.PLATFORM_PRIVATE_KEY) {
  console.error("PLATFORM_PRIVATE_KEY .env içinde yok.");
  process.exit(1);
}

// RPC_URL ortam değişkeni .env içindeki SOLANA_RPC_URL değerinin önüne geçer.
const rpc = createSolanaRpc(process.env.RPC_URL || env.SOLANA_RPC_URL || "https://api.devnet.solana.com");
const signer = await createKeyPairSignerFromBytes(base58.decode(env.PLATFORM_PRIVATE_KEY));
const mint = address(DEVNET_USDC);
const [ata] = await findAssociatedTokenPda({ owner: signer.address, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });

console.log(`Platform: ${signer.address}`);
console.log(`USDC hesabı: ${ata}`);

const existing = await rpc.getAccountInfo(ata, { encoding: "base64" }).send();
if (existing.value) {
  console.log("USDC hesabı zaten var. Yapılacak bir şey yok.");
  process.exit(0);
}

const { value: latest } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
const message = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(signer, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(latest, m),
  (m) => appendTransactionMessageInstructions(
    [getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata, owner: signer.address, mint })], m),
);
const signed = await signTransactionMessageWithSigners(message);
const sig = getSignatureFromTransaction(signed);
await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64", preflightCommitment: "confirmed" }).send();
console.log("İşlem gönderildi, onay bekleniyor…");

for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 2000));
  const { value } = await rpc.getSignatureStatuses([sig], { searchTransactionHistory: true }).send();
  const s = value[0];
  if (s?.err) {
    console.error(`İşlem başarısız: ${JSON.stringify(s.err, (_k, v) => (typeof v === "bigint" ? v.toString() : v))}`);
    process.exit(1);
  }
  if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) {
    console.log("✓ Platformun USDC hesabı açıldı.");
    console.log(`https://explorer.solana.com/tx/${sig}?cluster=devnet`);
    process.exit(0);
  }
}
console.error(`Onay zaman aşımına uğradı. İşlemi kontrol edin: https://explorer.solana.com/tx/${sig}?cluster=devnet`);
process.exit(1);
