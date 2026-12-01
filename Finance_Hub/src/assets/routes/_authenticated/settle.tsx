import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, HandCoins, MessageCircle, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useExpenses, money, todayIso, useInvalidateFamilyData } from "@/lib/family";
import { sendChatMessage } from "@/lib/chat";
import { PageHeader, Card, Field, Empty, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/settle")({
  head: () => ({
    meta: [
      { title: "Settle up — FamilyPurse" },
      { name: "description", content: "See who owes whom in your family and record paid balances." },
      { property: "og:title", content: "Settle up — FamilyPurse" },
      { property: "og:description", content: "See who owes whom in your family and record paid balances." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettlePage,
});

type Transfer = { from: string; to: string; amount: number };

function SettlePage() {
  const { family, members, nameOf, currency, userId, isOwner } = useFamily();
  const { data: expenses = [] } = useExpenses(family?.id);
  const invalidate = useInvalidateFamilyData();
  const settlementsQ = useQuery({
    queryKey: ["settlements", family?.id],
    enabled: !!family?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("family_settlements").select("*").eq("family_id", family!.id)
        .order("settled_on", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const settlements = settlementsQ.data ?? [];

  // Every expense is split equally among current members.
  const { balances, transfers, totalShared } = useMemo(() => {
    const ids = members.map((m) => m.user_id);
    const bal: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
    let total = 0;
    if (ids.length > 0) {
      for (const e of expenses) {
        const amt = Number(e.amount) || 0;
        total += amt;
        const share = amt / ids.length;
        for (const i of ids) bal[i] -= share;
        if (e.spent_by in bal) bal[e.spent_by] += amt;
      }
    }
    for (const s of settlements) {
      const a = Number(s.amount) || 0;
      if (s.from_user in bal) bal[s.from_user] += a;
      if (s.to_user in bal) bal[s.to_user] -= a;
    }
    const debtors = ids.filter((i) => bal[i] < -0.5).map((i) => ({ id: i, v: -bal[i] })).sort((a, b) => b.v - a.v);
    const creditors = ids.filter((i) => bal[i] > 0.5).map((i) => ({ id: i, v: bal[i] })).sort((a, b) => b.v - a.v);
    const tr: Transfer[] = [];
    let d = 0, c = 0;
    while (d < debtors.length && c < creditors.length) {
      const x = Math.min(debtors[d].v, creditors[c].v);
      tr.push({ from: debtors[d].id, to: creditors[c].id, amount: Math.round(x * 100) / 100 });
      debtors[d].v -= x; creditors[c].v -= x;
      if (debtors[d].v < 0.5) d++;
      if (creditors[c].v < 0.5) c++;
    }
    return { balances: bal, transfers: tr, totalShared: total };
  }, [members, expenses, settlements]);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = () => { settlementsQ.refetch(); invalidate(); };

  const record = async (f: string, t: string, a: number, n?: string) => {
    if (!family || !userId) return;
    if (!f || !t || f === t || !(a > 0)) { toast.error("Pick two different people and an amount"); return; }
    setSaving(true);
    const { error } = await supabase.from("family_settlements").insert({
      family_id: family.id, from_user: f, to_user: t, amount: a, note: n || null, settled_on: todayIso(),
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Recorded ${money(a, currency)} from ${nameOf(f)} to ${nameOf(t)}`);
    setAmount(""); setNote("");
    const chatErr = await sendChatMessage(
      family.id,
      userId,
      `${nameOf(f)} paid ${money(a, currency)} to ${nameOf(t)}${n ? ` · ${n}` : ""}`,
    );
    if (chatErr) console.error("Chat note failed:", chatErr);
    refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("family_settlements").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Payment removed");
    refresh();
  };

  return (
    <div className="px-4 md:px-6 pt-6 space-y-5">
      <PageHeader eyebrow="Balances" title="Settle up" />
      <p className="text-sm text-muted-foreground">
        All expenses ({money(totalShared, currency)}) are split equally between {members.length} member{members.length === 1 ? "" : "s"}. Whoever paid gets credit.
      </p>
      <Link
        to="/chat"
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-card/80 ring-1 ring-border px-3 py-1.5 text-xs font-medium hover:ring-primary/50"
      >
        <MessageCircle className="size-3.5 text-primary" /> Talk it over in the family chat
      </Link>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => {
          const b = balances[m.user_id] ?? 0;
          const tone = b > 0.5 ? "text-primary" : b < -0.5 ? "text-destructive" : "text-muted-foreground";
          return (
            <Card key={m.user_id}>
              <p className="text-sm font-medium">{m.display_name}{m.user_id === userId && " (you)"}</p>
              <p className={`mt-1 text-2xl font-semibold ${tone}`}>{money(Math.abs(b), currency)}</p>
              <p className="text-xs text-muted-foreground">{b > 0.5 ? "gets back" : b < -0.5 ? "owes" : "all settled"}</p>
            </Card>
          );
        })}
      </div>

      <Card>
        <h2 className="font-semibold">Suggested payments</h2>
        {transfers.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Everyone is settled up.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {transfers.map((t, i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <span className="text-sm font-medium">{nameOf(t.from)}</span>
                <ArrowRight className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium flex-1">{nameOf(t.to)}</span>
                <span className="text-sm font-semibold">{money(t.amount, currency)}</span>
                <button
                  disabled={saving}
                  onClick={() => record(t.from, t.to, t.amount, "Settle up")}
                  className="rounded-full bg-primary text-primary-foreground text-xs font-semibold px-3 py-1.5 disabled:opacity-50"
                >Mark paid</button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="font-semibold">Record a payment</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Who paid">
            <select className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">Select…</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
            </select>
          </Field>
          <Field label="Paid to">
            <select className={inputCls} value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Select…</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
            </select>
          </Field>
          <Field label="Amount">
            <input className={inputCls} type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Note (optional)">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. UPI transfer" />
          </Field>
        </div>
        <button
          disabled={saving}
          onClick={() => record(from, to, parseFloat(amount), note)}
          className="mt-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold px-4 py-2.5 disabled:opacity-50"
        >Save payment</button>
      </Card>

      <div className="space-y-2 pb-6">
        <h2 className="font-semibold">Payment history</h2>
        {settlements.length === 0 ? (
          <Empty icon={<HandCoins className="size-6" />} title="No payments yet" sub="Recorded payments will show up here." />
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-border">
              {settlements.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{nameOf(s.from_user)} paid {nameOf(s.to_user)}</p>
                    <p className="text-xs text-muted-foreground truncate">{s.settled_on}{s.note ? ` · ${s.note}` : ""}</p>
                  </div>
                  <span className="text-sm font-semibold">{money(s.amount, currency)}</span>
                  {(s.created_by === userId || isOwner) && (
                    <button aria-label="Remove payment" onClick={() => remove(s.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
