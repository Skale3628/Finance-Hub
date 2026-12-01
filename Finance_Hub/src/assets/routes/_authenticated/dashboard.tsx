import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, CalendarClock, ScanLine, PiggyBank, Landmark } from "lucide-react";
import { useFamily, useExpenses, useBudgets, useBills, useObligations, money, monthRange, daysUntil } from "@/lib/family";
import { Card, Empty, PageHeader } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Home — FamilyPurse" },
      { name: "description", content: "Your family's spending this month at a glance." },
      { property: "og:title", content: "Home — FamilyPurse" },
      { property: "og:description", content: "Your family's spending this month at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { family, currency, members, nameOf, userId } = useFamily();
  const range = monthRange();
  const { data: expenses = [] } = useExpenses(family?.id, range);
  const { data: budgets = [] } = useBudgets(family?.id);
  const { data: bills = [] } = useBills(family?.id);
  const { data: obligations = [] } = useObligations(family?.id);

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const mine = expenses.filter((e) => e.spent_by === userId).reduce((s, e) => s + Number(e.amount), 0);
  const totalBudget = budgets.reduce((s, b) => s + Number(b.monthly_limit), 0);
  const byCat = new Map<string, number>();
  expenses.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount)));
  const overBudget = budgets.filter((b) => (byCat.get(b.category) ?? 0) > Number(b.monthly_limit));
  const upcoming = bills.filter((b) => b.active && daysUntil(b.next_due) <= 7);
  const upcomingOb = obligations.filter((o) => o.active && daysUntil(o.next_due) <= 7);
  const byMember = members
    .map((m) => ({ name: m.display_name, amt: expenses.filter((e) => e.spent_by === m.user_id).reduce((s, e) => s + Number(e.amount), 0) }))
    .sort((a, b) => b.amt - a.amt);
  const monthName = new Date().toLocaleDateString(undefined, { month: "long" });

  return (
    <div className="px-5 pt-12 pb-6 space-y-6">
      <PageHeader eyebrow={family?.name} title={`${monthName} at home`} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Family spent" value={money(total, currency)} sub={`${expenses.length} expenses`} highlight />
        <Stat label="You spent" value={money(mine, currency)} sub="this month" />
        <Stat
          label="Budget left"
          value={totalBudget ? money(Math.max(0, totalBudget - total), currency) : "—"}
          sub={totalBudget ? `of ${money(totalBudget, currency)}` : "No budget set"}
        />
        <Stat label="Bills due soon" value={String(upcoming.length + upcomingOb.length)} sub="next 7 days" />
      </div>

      {(overBudget.length > 0 || upcoming.length > 0 || upcomingOb.length > 0) && (
        <div className="space-y-2">
          {overBudget.map((b) => (
            <Link key={b.id} to="/budgets" className="flex items-center gap-3 rounded-2xl bg-destructive/15 ring-1 ring-destructive/40 px-4 py-3 text-sm">
              <PiggyBank className="size-4 text-destructive" />
              <span className="flex-1"><b>{b.category}</b> is over budget: {money(byCat.get(b.category) ?? 0, currency)} of {money(b.monthly_limit, currency)}</span>
            </Link>
          ))}
          {upcoming.map((b) => {
            const d = daysUntil(b.next_due);
            return (
              <Link key={b.id} to="/bills" className="flex items-center gap-3 rounded-2xl bg-warning/15 ring-1 ring-warning/40 px-4 py-3 text-sm">
                <CalendarClock className="size-4 text-warning" />
                <span className="flex-1"><b>{b.name}</b> {money(b.amount, currency)} — {d < 0 ? `overdue by ${-d} day${d === -1 ? "" : "s"}` : d === 0 ? "due today" : `due in ${d} day${d === 1 ? "" : "s"}`}</span>
              </Link>
            );
          })}
          {upcomingOb.map((o) => {
            const d = daysUntil(o.next_due);
            return (
              <Link key={o.id} to="/loans" className="flex items-center gap-3 rounded-2xl bg-warning/15 ring-1 ring-warning/40 px-4 py-3 text-sm">
                <Landmark className="size-4 text-warning" />
                <span className="flex-1"><b>{o.name}</b> {money(o.installment_amount, currency)} — {d < 0 ? `overdue by ${-d} day${d === -1 ? "" : "s"}` : d === 0 ? "due today" : `due in ${d} day${d === 1 ? "" : "s"}`}</span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent expenses</h2>
            <Link to="/expenses" className="text-xs font-medium text-primary inline-flex items-center gap-1">See all <ArrowUpRight className="size-3.5" /></Link>
          </div>
          <ul className="mt-3 space-y-2">
            {expenses.slice(0, 6).map((e) => (
              <li key={e.id}>
                <Link to="/expenses/$id" params={{ id: e.id }} className="flex items-center justify-between rounded-2xl bg-card/80 ring-1 ring-border px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{e.merchant || e.category}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(e.expense_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {e.category} · {nameOf(e.spent_by)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{money(e.amount, currency)}</p>
                </Link>
              </li>
            ))}
            {expenses.length === 0 && (
              <li>
                <Link to="/expenses/new" search={{ mode: "scan" }}>
                  <Empty icon={<ScanLine className="size-7" />} title="No expenses this month" sub="Tap here to scan your first bill." />
                </Link>
              </li>
            )}
          </ul>
        </div>
        <Card>
          <h2 className="text-base font-semibold">Who spent what</h2>
          <ul className="mt-3 space-y-3">
            {byMember.map((m) => (
              <li key={m.name}>
                <div className="flex justify-between text-sm"><span>{m.name}</span><span className="tabular-nums font-medium">{money(m.amt, currency)}</span></div>
                <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${total ? (m.amt / total) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`rounded-3xl p-4 ring-1 ${highlight ? "bg-primary/15 ring-primary/40" : "bg-card/80 ring-border"}`}>
      <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
