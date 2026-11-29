// Supabase istemcisi — operatör YETKİSİ burada tutulur (kimlik doğrulama Clerk'te).
// Anahtarlar yalnızca frontend/.env.local'den okunur (tek env dosyası, bkz. .env.example).
// Clerk, Supabase'e "third-party auth" olarak bağlandığından istek, Clerk oturum token'ı ile
// imzalanır; RLS politikaları auth.jwt() ->> 'sub' (= Clerk user id) üzerinden çalışır.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
// Yeni Supabase projeleri `sb_publishable_...` anahtarını önerir. Eski anon/public JWT adı da
// mevcut deployment'ları bozmamak için fallback olarak desteklenir.
const SUPABASE_PUBLIC_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  ""
).trim();

/** URL + tarayıcıda kullanılabilen anahtar verilmişse Supabase etkindir. */
export const supabaseEnabled = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_PUBLIC_KEY.length > 0;

export type TokenGetter = () => Promise<string | null>;

/** Clerk oturum token'ını her istekte tazeleyen bir Supabase istemcisi üretir. */
export function createSupabaseClient(getToken: TokenGetter): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    accessToken: async () => (await getToken()) ?? null,
  });
}

export interface OperatorRecord {
  id: string;
  clerk_user_id: string;
  email: string | null;
  display_name: string | null;
  role: "operator" | "admin";
  active: boolean;
  created_at: string;
  created_by?: string | null;
}
