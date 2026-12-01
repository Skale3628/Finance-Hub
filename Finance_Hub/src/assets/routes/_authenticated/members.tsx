import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { MessageCircle, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useExpenses, money, monthRange } from "@/lib/family";
import { useFamilyChat } from "@/lib/chat";
import { PageHeader, Card, Empty } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/members")({
  head: () => ({
    meta: [
      { title: "Family dashboard — FamilyPurse" },
      { name: "description", content: "See each family member's spending, top categories and balance." },
      { property: "og:title", content: "Family dashboard — FamilyPurse" },
      { property: "og:description", content: "See each family member's spending, top categories and balance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MembersDashboard,
});

function MembersDashboard() {
  const { family, members, currency, userId, nameOf } = useFamily();
  const familyId = family?.id;
  const { data: expenses = [] } = useExpenses(familyId);
  const { data: chat = [] } = useFamilyChat(familyId);
  const [selected, setSelected] = useState<string | null>(null);
  const { data: settlements = [] } = useQuery({
    queryKey: ["settlements", family?.id],
    enabled: !!familyId,
    queryFn: async () => {
      if (!familyId) return [];
      const { data, error } = await supabase.from("family_settlements").select("*").eq("family_id", familyId);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { start, end } = monthRange();
  const stats = useMemo(() => {
    const ids = members.map((m) => m.user_id);
    const out: Record<string, { month: number; prevMonth: number; all: number; count: number; balance: number; cats: Record<string, number>; recent: typeof expenses }> = {};
    for (const i of ids) out[i] = { month: 0, prevMonth: 0, all: 0, count: 0, balance: 0, cats: {}, recent: [] };
    const prev = monthRange(new Date(new Date(start).getFullYear(), new Date(start).getMonth() - 1, 1));
    for (const e of expenses) {
      const amt = Number(e.amount) || 0;
      if (ids.length) for (const i of ids) out[i].balance -= amt / ids.length;
      const s = out[e.spent_by];
      if (!s) continue;
      s.balance += amt;
      s.all += amt;
      s.count++;
      if (e.expense_date >= start && e.expense_date <= end) {
        s.month += amt;
        s.cats[e.category] = (s.cats[e.category] ?? 0) + amt;
      } else if (e.expense_date >= prev.start && e.expense_date <= prev.end) s.prevMonth += amt;
      if (s.recent.length < 5) s.recent.push(e);
    }
    for (const t of settlements) {
      const a = Number(t.amount) || 0;
      if (out[t.from_user]) out[t.from_user].balance += a;
      if (out[t.to_user]) out[t.to_user].balance -= a;
    }
    return out;
  }, [members, expenses, settlements, start, end]);

  const familyMonth = Object.values(stats).reduce((s, x) => s + x.month, 0);
  const sel = selected ?? userId ?? members[0]?.user_id ?? null;
  const ordered = [...members].sort((a, b) => (stats[b.user_id]?.month ?? 0) - (stats[a.user_id]?.month ?? 0));

  if (!family) return null;
  if (members.length === 0) return <Empty icon={<UsersRound />} title="No members yet" sub="Invite family from the Family page." />;

  const s = sel ? stats[sel] : undefined;
  const selMember = members.find((m) => m.user_id === sel);
  const chatRecent = chat.slice(-3);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Family dashboard" title="Who's spending what" />
      <p className="text-sm text-muted-foreground">This month the family spent <span className="font-semibold text-foreground">{money(familyMonth, currency)}</span>. Tap a person to see their details.</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((m) => {
          const x = stats[m.user_id];
          const share = familyMonth ? (x.month / familyMonth) * 100 : 0;
          const change = x.prevMonth ? ((x.month - x.prevMonth) / x.prevMonth) * 100 : null;
          const active = m.user_id === sel;
          return (
            <button key={m.user_id} onClick={() => setSelected(m.user_id)} className="text-left">
              <Card className={active ? "ring-2 ring-primary" : ""}>
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 font-semibold text-primary">
                    {(m.display_name || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{m.display_name}{m.user_id === userId ? " (you)" : ""}</div>
                    <div className="text-xs text-muted-foreground">{m.role === "owner" ? "Owner" : "Member"} · {x.count} expenses</div>
                  </div>
                </div>
                <div className="mt-4 text-2xl font-semibold">{money(x.month, currency)}</div>
                <div className="text-xs text-muted-foreground">
                  this month{change !== null && ` · ${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(0)}% vs last month`}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary" style={{ width: `${share}%` }} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{share.toFixed(0)}% of family spending</div>
                <div className={`mt-3 text-sm font-medium ${x.balance >= 0 ? "text-primary" : "text-destructive"}`}>
                  {Math.abs(x.balance) < 0.5 ? "All settled" : x.balance > 0 ? `Gets back ${money(x.balance, currency)}` : `Owes ${money(-x.balance, currency)}`}
                </div>
              </Card>
            </button>
          );
        })}
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            <MessageCircle className="size-4 text-primary" /> Family chat
          </h3>
          <Link to="/chat" className="text-xs font-medium text-primary">Open chat</Link>
        </div>
        {chatRecent.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No messages yet — say hello or talk about a bill.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {chatRecent.map((m) => (
              <li key={m.id} className="text-sm">
                <span className="font-medium">{m.sender_id === userId ? "You" : nameOf(m.sender_id)}:</span>{" "}
                <span className="text-muted-foreground">{m.content}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {s && selMember && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <h3 className="font-semibold">{selMember.display_name}'s categories this month</h3>
            {Object.keys(s.cats).length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No spending yet this month.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {Object.entries(s.cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
                  <li key={c}>
                    <div className="flex justify-between text-sm"><span>{c}</span><span>{money(v, currency)}</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-accent" style={{ width: `${(v / s.month) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 text-xs text-muted-foreground">All-time total: {money(s.all, currency)}</div>
          </Card>
          <Card>
            <h3 className="font-semibold">Recent expenses</h3>
            {s.recent.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Nothing recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {s.recent.map((e) => (
                  <li key={e.id}>
                    <Link to="/expenses/$id" params={{ id: e.id }} className="flex justify-between py-2 text-sm hover:text-primary">
                      <span className="truncate">{e.merchant || e.category}<span className="ml-2 text-xs text-muted-foreground">{e.expense_date}</span></span>
                      <span className="font-medium">{money(e.amount, currency)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
