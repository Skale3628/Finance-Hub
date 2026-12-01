import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Receipt, Download } from "lucide-react";
import { useFamily, useExpenses, money, CATEGORIES } from "@/lib/family";
import { Empty, PageHeader, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/expenses/")({
  head: () => ({
    meta: [
      { title: "Expenses — FamilyPurse" },
      { name: "description", content: "Every family expense, searchable and filterable." },
      { property: "og:title", content: "Expenses — FamilyPurse" },
      { property: "og:description", content: "Every family expense, searchable and filterable." },
    ],
  }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { family, currency, members, nameOf } = useFamily();
  const { data: expenses = [], isPending } = useExpenses(family?.id);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [who, setWho] = useState("");
  const [month, setMonth] = useState("");

  const filtered = useMemo(
    () =>
      expenses.filter(
        (e) =>
          (!cat || e.category === cat) &&
          (!who || e.spent_by === who) &&
          (!month || e.expense_date.startsWith(month)) &&
          (!q || `${e.merchant ?? ""} ${e.notes ?? ""}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [expenses, cat, who, month, q],
  );
  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);

  function exportCsv() {
    const rows = [["Date", "Merchant", "Category", "Spent by", "Payment", "Amount", "Notes"]];
    filtered.forEach((e) => rows.push([e.expense_date, e.merchant ?? "", e.category, nameOf(e.spent_by), e.payment_method ?? "", String(e.amount), e.notes ?? ""]));
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "family-expenses.csv";
    a.click();
  }

  return (
    <div className="px-5 pt-12 pb-6 space-y-5">
      <PageHeader
        eyebrow={`${filtered.length} shown · ${money(total, currency)}`}
        title="Expenses"
        action={
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-full bg-card ring-1 ring-border px-3 py-2 text-xs font-medium">
            <Download className="size-3.5" /> CSV
          </button>
        }
      />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <input className={`${inputCls} col-span-2 md:col-span-1`} placeholder="Search shop or note" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className={inputCls} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">Everyone</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
        </select>
        <input type="month" className={`${inputCls} col-span-2 md:col-span-1`} value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <ul className="space-y-2">
        {filtered.map((e) => (
          <li key={e.id}>
            <Link to="/expenses/$id" params={{ id: e.id }} className="flex items-center justify-between rounded-2xl bg-card/80 ring-1 ring-border px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{e.merchant || e.category}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(e.expense_date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · {e.category} · {nameOf(e.spent_by)}
                  {e.receipt_path ? " · bill attached" : ""}
                </p>
              </div>
              <p className="text-sm font-semibold tabular-nums">{money(e.amount, currency)}</p>
            </Link>
          </li>
        ))}
        {!isPending && filtered.length === 0 && (
          <li><Empty icon={<Receipt className="size-7" />} title="Nothing here" sub="Add an expense or change your filters." /></li>
        )}
      </ul>
    </div>
  );
}
