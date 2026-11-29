// Statik export olduğundan Clerk istemci tarafında çalışır. Gönüllü alanı güvenli varsayılan olarak
// kapalıdır: geçerli bir anahtar yoksa VolunteerGate içeriği anonim olarak açmak yerine yapılandırma
// hatası gösterir.
export const CLERK_PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "").trim();
export const clerkEnabled = /^(pk_test_|pk_live_)/.test(CLERK_PUBLISHABLE_KEY);
