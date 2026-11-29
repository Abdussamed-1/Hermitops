const DEVICE_KEY = "vc.deviceId";

function deviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

/**
 * Aynı Clerk hesabı + tarayıcı profili için kararlı, hesaplar ve cihazlar arasında benzersiz
 * bir worker kimliği üretir. Clerk kullanıcı kimliği WebSocket'e ham biçimde gönderilmez.
 */
export async function createWorkerId(clerkUserId: string | null): Promise<string> {
  if (clerkUserId) {
    try {
      const assigned = localStorage.getItem(`vc.workerId.${clerkUserId}`);
      if (assigned) return assigned;
    } catch {
      /* kalıcı depolama yoksa deterministik kimlik üret */
    }
  }
  const seed = `${clerkUserId ?? "guest"}:${deviceId()}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `w_${hex.slice(0, 40)}`;
}
