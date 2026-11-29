"use client";
import { useCallback, useEffect, useState } from "react";
import { useOperatorContext } from "@/components/OperatorGate";
import type { OperatorRecord } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldAlert, UserPlus, Users } from "lucide-react";

export default function OperatorsPage() {
  const { configured, isAdmin, clerkUserId, client } = useOperatorContext();
  const [rows, setRows] = useState<OperatorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [clerkId, setClerkId] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"operator" | "admin">("operator");

  const load = useCallback(async () => {
    if (!client) return;
    setLoading(true); setError(null);
    const { data, error } = await client.from("operators").select("*").order("created_at", { ascending: true });
    if (error) setError(error.message);
    else setRows((data as OperatorRecord[]) ?? []);
    setLoading(false);
  }, [client]);

  useEffect(() => { if (configured && isAdmin) load(); else setLoading(false); }, [configured, isAdmin, load]);

  if (!configured) return <Notice title="Supabase yapılandırılmadı"
    body="Operatör yönetimi için frontend/.env.local içine NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY ekleyin, ardından supabase/migrations altındaki SQL'i çalıştırın." />;
  if (!isAdmin) return <Notice title="Yalnızca adminler"
    body="Operatör ekleyip çıkarmak için admin rolü gerekir. Mevcut bir admin seni yükseltebilir." />;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!client || !clerkId.trim()) return;
    setBusy(true); setError(null);
    const { error } = await client.from("operators").insert({
      clerk_user_id: clerkId.trim(),
      email: email.trim() || null,
      display_name: displayName.trim() || null,
      role,
      created_by: clerkUserId,
    });
    if (error) setError(error.message);
    else { setClerkId(""); setEmail(""); setDisplayName(""); setRole("operator"); await load(); }
    setBusy(false);
  }

  async function patch(row: OperatorRecord, change: Partial<Pick<OperatorRecord, "active" | "role">>) {
    if (!client) return;
    setBusy(true); setError(null);
    const { error } = await client.from("operators").update(change).eq("id", row.id);
    if (error) setError(error.message);
    else await load();
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="eyebrow"><Users /> Erişim yönetimi</span>
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Operatörler</h1>
        <p className="max-w-2xl text-muted-foreground">Konsola kimlerin erişeceğini buradan belirle. Kimlik Clerk ile doğrulanır; yetki Supabase'de tutulur.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus size={18} /> Operatör ekle</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
            <Field label="Clerk User ID"><Input value={clerkId} onChange={(e) => setClerkId(e.target.value)} placeholder="user_..." required /></Field>
            <Field label="E-posta (isteğe bağlı)"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="kisi@ornek.com" /></Field>
            <Field label="Görünen ad (isteğe bağlı)"><Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></Field>
            <Field label="Rol">
              <Select value={role} onChange={(e) => setRole(e.target.value as "operator" | "admin")}>
                <option value="operator">operator</option>
                <option value="admin">admin</option>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy || !clerkId.trim()}>{busy ? "Ekleniyor…" : "Ekle"}</Button>
            </div>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">Clerk User ID'yi Clerk panelinden (Users → kullanıcı → User ID) alın; <code>user_</code> ile başlar.</p>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Tanımlı operatörler</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={16} /> Yükleniyor…</div>
          ) : rows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">Henüz operatör yok. İlk admini Supabase SQL editöründen ekleyin (migration dosyasındaki örnek).</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Kullanıcı</th>
                    <th className="py-2 pr-3 font-medium">Clerk ID</th>
                    <th className="py-2 pr-3 font-medium">Rol</th>
                    <th className="py-2 pr-3 font-medium">Durum</th>
                    <th className="py-2 font-medium">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const isSelf = r.clerk_user_id === clerkUserId;
                    return (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-2 pr-3"><div className="font-medium">{r.display_name ?? "—"}</div><div className="text-xs text-muted-foreground">{r.email ?? ""}</div></td>
                        <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">{r.clerk_user_id}</td>
                        <td className="py-2 pr-3"><Badge variant={r.role === "admin" ? "default" : "secondary"}>{r.role}</Badge></td>
                        <td className="py-2 pr-3"><Badge variant={r.active ? "success" : "destructive"}>{r.active ? "aktif" : "pasif"}</Badge></td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" disabled={busy || isSelf} onClick={() => patch(r, { role: r.role === "admin" ? "operator" : "admin" })}>
                              {r.role === "admin" ? "Admini kaldır" : "Admin yap"}
                            </Button>
                            <Button size="sm" variant="outline" disabled={busy || isSelf} onClick={() => patch(r, { active: !r.active })}>
                              {r.active ? "Devre dışı" : "Etkinleştir"}
                            </Button>
                          </div>
                          {isSelf && <span className="text-xs text-muted-foreground">kendini değiştiremezsin</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto flex min-h-[40vh] max-w-md items-center">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border bg-muted/40"><ShieldAlert className="text-amber-500" /></div>
          <CardTitle className="text-xl">{title}</CardTitle>
        </CardHeader>
        <CardContent><p className="text-sm text-muted-foreground">{body}</p></CardContent>
      </Card>
    </div>
  );
}
