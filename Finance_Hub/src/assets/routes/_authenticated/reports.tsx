import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFamily, useExpenses, money, categoryColor } from "@/lib/family";
import { Card, PageHeader } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — FamilyPurse" },
      { name: "description", content: "Monthly trends, category split and spending per family member." },
      { property: "og:title", content: "Reports — FamilyPurse" },
      { property: "og:description", content: "Monthly trends, category split and spending per family member." },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { family, currency, members } = useFamily();
  const { data: expenses = [] } = useExpenses(family?.id);

  const { months, cats, people, thisMonth, lastMonth } = useMemo(() => {
    const now = new Date();
    const keys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    const months = keys.map((k) => ({
      label: new Date(k + "-01").toLocaleDateString(undefined, { month: "short" }),
      total: expenses.filter((e) => e.expense_date.startsWith(k)).reduce((s, e) => s + Number(e.amount), 0),
    }));
    const cur = keys[5];
    const cm = expenses.filter((e) => e.expense_date.startsWith(cur));
    const catMap = new Map<string, number>();
    cm.forEach((e) => catMap.set(e.category, (catMap.get(e.category) ?? 0) + Number(e.amount)));
    const cats = [...catMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const people = members.map((m) => ({ name: m.display_name, total: cm.filter((e) => e.spent_by === m.user_id).reduce((s, e) => s + Number(e.amount), 0) }));
    return { months, cats, people, thisMonth: months[5].total, lastMonth: months[4].total };
  }, [expenses, members]);

  const change = lastMonth ? ((thisMonth - lastMonth) / lastMonth) * 100 : 0;
  const tip = { contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }, formatter: (v: number) => money(v, currency) };

  return (
    <div className="px-5 pt-12 pb-6 space-y-5">
      <PageHeader
        eyebrow={lastMonth ? `${change >= 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(0)}% vs last month` : "This month"}
        title={money(thisMonth, currency)}
      />
      <Card>
        <h2 className="font-semibold">Last 6 months</h2>
        <div className="h-60 mt-3">
          <ResponsiveContainer>
            <BarChart data={months}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--muted-foreground)" fontSize={11} width={60} />
              <Tooltip {...tip} cursor={{ fill: "var(--accent)" }} />
              <Bar dataKey="total" fill="var(--primary)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Where it went (this month)</h2>
          {cats.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No spending yet.</p> : (
            <>
              <div className="h-52 mt-2">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={cats} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                      {cats.map((c, i) => <Cell key={c.name} fill={categoryColor(c.name, i)} />)}
                    </Pie>
                    <Tooltip {...tip} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1.5 text-sm">
                {cats.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: categoryColor(c.name, i) }} />
                    <span className="flex-1">{c.name}</span>
                    <span className="tabular-nums">{money(c.value, currency)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">By family member (this month)</h2>
          <div className="h-60 mt-3">
            <ResponsiveContainer>
              <BarChart data={people} layout="vertical">
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" stroke="var(--muted-foreground)" fontSize={12} width={80} />
                <Tooltip {...tip} cursor={{ fill: "var(--accent)" }} />
                <Bar dataKey="total" fill="var(--chart-3)" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
