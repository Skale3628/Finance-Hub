import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Landmark, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useExpenses, useIncomes, money, todayIso, useInvalidateFamilyData } from "@/lib/family";
import { buildMonthlyCashFlow } from "@/lib/cash-flow";
import { Card, Empty, Field, PageHeader, inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/cash-flow")({
  head: () => ({
    meta: [
      { title: "Cash flow — FamilyPurse" },
      { name: "description", content: "Track family income, expenses, loan payments and monthly cash flow." },
      { property: "og:title", content: "Cash flow — FamilyPurse" },
      { property: "og:description", content: "Track family income, expenses, loan payments and monthly cash flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CashFlowPage,
});

function currentMonth() {
  return todayIso().slice(0, 7);
}

function displayDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function CashFlowPage() {
  const { family, currency, members, nameOf, userId, isOwner } = useFamily();
  const { data: expenses = [], isPending: expensesPending } = useExpenses(family?.id);
  const { data: incomes = [], isPending: incomesPending } = useIncomes(family?.id);
  const invalidate = useInvalidateFamilyData();
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(currentMonth);
  const [source, setSource] = useState("");
  const [amount, setAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(todayIso());
  const [receivedBy, setReceivedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const monthFlow = useMemo(
    () => buildMonthlyCashFlow(incomes, expenses, month, 1)[0],
    [incomes, expenses, month],
  );
  const trend = useMemo(
    () => buildMonthlyCashFlow(incomes, expenses, month, 6).map((entry) => ({
      ...entry,
      label: new Date(`${entry.month}-01T00:00:00`).toLocaleDateString(undefined, { month: "short" }),
    })),
    [incomes, expenses, month],
  );

  const monthIncomes = incomes.filter((entry) => entry.income_date.startsWith(month));
  const monthExpenses = expenses.filter((entry) => entry.expense_date.startsWith(month));
  const transactions = [
    ...monthIncomes.map((entry) => ({
      id: `income-${entry.id}`,
      date: entry.income_date,
      label: entry.source,
      person: nameOf(entry.received_by),
      amount: Number(entry.amount),
      kind: "income" as const,
      row: entry,
    })),
    ...monthExpenses.map((entry) => {
      const loanPayment = entry.category === "EMI & Loans" || /(?:loan|emi|insurance) payment/i.test(entry.notes ?? "");
      return {
        id: `expense-${entry.id}`,
        date: entry.expense_date,
        label: entry.merchant || entry.category,
        person: nameOf(entry.spent_by),
        amount: Number(entry.amount),
        kind: loanPayment ? "loan" as const : "expense" as const,
        row: entry,
      };
    }),
  ].sort((a, b) => b.date.localeCompare(a.date));

  async function addIncome(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!family || !userId) return;
    const numericAmount = Number(amount);
    if (!source.trim() || !(numericAmount > 0) || !incomeDate) {
      toast.error("Enter an income source, date and amount greater than zero");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("family_income").insert({
      family_id: family.id,
      created_by: userId,
      received_by: receivedBy || userId,
      source: source.trim(),
      amount: numericAmount,
      income_date: incomeDate,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Income added to cash flow");
    setSource("");
    setAmount("");
    setNotes("");
    setIncomeDate(todayIso());
    setMonth(incomeDate.slice(0, 7));
    setReceivedBy("");
    invalidate();
  }

  async function removeIncome(id: string) {
    if (!confirm("Remove this income entry?")) return;
    const { error } = await supabase.from("family_income").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Income removed");
    await queryClient.invalidateQueries({ queryKey: ["income", family?.id] });
  }

  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const loading = expensesPending || incomesPending;

  return (
    <div className="px-5 pt-12 pb-8 space-y-6">
      <PageHeader
        eyebrow="Money in · money out"
        title="Cash flow"
        action={(
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><Link to="/expenses"><ArrowUpRight /> Expenses</Link></Button>
            <Button asChild size="sm" variant="outline"><Link to="/loans"><Landmark /> Loans & EMIs</Link></Button>
          </div>
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Income is entered here; expenses include bills and loan payments recorded in your tracker.</p>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="text-muted-foreground">Month</span>
          <input aria-label="Cash flow month" type="month" className={`${inputCls} w-auto`} value={month} onChange={(event) => setMonth(event.target.value || currentMonth())} />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Money in" value={money(monthFlow?.income ?? 0, currency)} detail={`${monthIncomes.length} income entries`} tone="text-success" />
        <Stat label="Money out" value={money(monthFlow?.outgoing ?? 0, currency)} detail={`${monthExpenses.length} expenses, including loans`} tone="text-destructive" />
        <Stat label="Net cash flow" value={money(monthFlow?.net ?? 0, currency)} detail="Income minus all recorded expenses" tone={(monthFlow?.net ?? 0) >= 0 ? "text-primary" : "text-destructive"} />
      </div>

      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          <div>
            <h2 className="font-semibold">Monthly trend</h2>
            <p className="text-xs text-muted-foreground">Income and outgoing money over the six months ending {monthLabel}.</p>
          </div>
          <Card className="p-3 sm:p-4">
            <div className="h-64" role="img" aria-label="Bar chart of monthly income and outgoing money">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} width={56} tickFormatter={(value: number) => new Intl.NumberFormat(undefined, { notation: "compact" }).format(value)} />
                  <Tooltip
                    formatter={(value: number, name: string) => [money(value, currency), name === "income" ? "Money in" : "Money out"]}
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }}
                    cursor={{ fill: "var(--accent)" }}
                  />
                  <Bar dataKey="income" name="Money in" fill="var(--success)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outgoing" name="Money out" fill="var(--destructive)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <div>
            <h2 className="font-semibold">Add income</h2>
            <p className="text-xs text-muted-foreground">Record pay, freelance work, gifts or other money received.</p>
          </div>
          <Card>
            <form onSubmit={addIncome} className="space-y-3">
              <Field label="Income source">
                <input className={inputCls} maxLength={120} required placeholder="e.g. Salary, freelance work" value={source} onChange={(event) => setSource(event.target.value)} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={`Amount (${currency})`}>
                  <input className={inputCls} required type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
                </Field>
                <Field label="Received on">
                  <input className={inputCls} required type="date" value={incomeDate} onChange={(event) => setIncomeDate(event.target.value)} />
                </Field>
              </div>
              <Field label="Received by">
                <select className={inputCls} value={receivedBy} onChange={(event) => setReceivedBy(event.target.value)}>
                  <option value="">You</option>
                  {members.filter((member) => member.user_id !== userId).map((member) => <option key={member.user_id} value={member.user_id}>{member.display_name}</option>)}
                </select>
              </Field>
              <Field label="Note (optional)">
                <input className={inputCls} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add a note" />
              </Field>
              <Button type="submit" className="w-full" disabled={saving || !family || !userId}>
                <Plus /> {saving ? "Saving…" : "Add income"}
              </Button>
            </form>
          </Card>
        </div>
      </section>

      <section className="space-y-3 pb-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">{monthLabel} activity</h2>
            <p className="text-xs text-muted-foreground">Income, everyday spending and loan payments.</p>
          </div>
          <span className="text-xs text-muted-foreground">{transactions.length} entries</span>
        </div>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading cash flow…</p>
        ) : transactions.length === 0 ? (
          <Empty icon={<ArrowLeftRight className="size-6" />} title="No activity this month" sub="Add income or record an expense to see your cash flow." />
        ) : (
          <ul className="divide-y divide-border">
            {transactions.map((transaction) => {
              const isIncome = transaction.kind === "income";
              const isLoan = transaction.kind === "loan";
              const incomeEntry = isIncome ? transaction.row : null;
              const expenseEntry = !isIncome ? transaction.row : null;
              const canDeleteIncome = incomeEntry ? (incomeEntry.created_by === userId || isOwner) : false;
              return (
                <li key={transaction.id} className="flex items-center gap-3 py-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${isIncome ? "bg-success/15 text-success" : isLoan ? "bg-warning/15 text-warning" : "bg-destructive/10 text-destructive"}`}>
                    {isIncome ? <ArrowDownLeft className="size-4" /> : isLoan ? <Landmark className="size-4" /> : <ArrowUpRight className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    {expenseEntry ? (
                      <Link to="/expenses/$id" params={{ id: expenseEntry.id }} className="block truncate text-sm font-medium hover:text-primary">{transaction.label}</Link>
                    ) : (
                      <p className="truncate text-sm font-medium">{transaction.label}</p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">{displayDate(transaction.date)} · {transaction.person}{isLoan ? " · Loan / EMI" : isIncome ? " · Income" : " · Expense"}</p>
                  </div>
                  <span className={`whitespace-nowrap text-sm font-semibold tabular-nums ${isIncome ? "text-success" : "text-foreground"}`}>
                    {isIncome ? "+" : "−"}{money(transaction.amount, currency)}
                  </span>
                  {canDeleteIncome && incomeEntry && (
                    <Button variant="ghost" size="icon" aria-label={`Remove ${incomeEntry.source} income`} onClick={() => removeIncome(incomeEntry.id)}>
                      <Trash2 className="text-muted-foreground" />
                    </Button>
                  )}
                  {isLoan && <Link to="/loans" aria-label="Open loans and EMIs" className="text-muted-foreground hover:text-primary"><Landmark className="size-4" /></Link>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-2 break-words text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </Card>
  );
}