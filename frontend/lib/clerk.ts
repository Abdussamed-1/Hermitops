// Clerk, yalnızca yayımlanabilir anahtar verilmişse etkinleşir. Anahtar yoksa gönüllü paneli
// kimlik doğrulaması olmadan açılır (build ve dev anahtarsız da çalışır). Statik export olduğundan
// istemci-taraflı @clerk/clerk-react kullanılır; sunucu/middleware tarafı yoktur.
export const CLERK_PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "").trim();
export const clerkEnabled = /^(pk_test_|pk_live_)/.test(CLERK_PUBLISHABLE_KEY);
