import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useExpenses, useBudgets, money, monthRange, CATEGORIES, useInvalidateFamilyData } from "@/lib/family";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/budgets")({
  head: () => ({
    meta: [
      { title: "Budgets — FamilyPurse" },
      { name: "description", content: "Set monthly spending limits for each category." },
      { property: "og:title", content: "Budgets — FamilyPurse" },
      { property: "og:description", content: "Set monthly spending limits for each category." },
    ],
  }),
  component: BudgetsPage,
});

function BudgetsPage() {
  const { family, currency } = useFamily();
  const { data: expenses = [] } = useExpenses(family?.id, monthRange());
  const { data: budgets = [] } = useBudgets(family?.id);
  const invalidate = useInvalidateFamilyData();
  const [cat, setCat] = useState<string>(CATEGORIES[0]);
  const [limit, setLimit] = useState("");

  const spent = (c: string) => expenses.filter((e) => e.category === c).reduce((s, e) => s + Number(e.amount), 0);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = parseFloat(limit);
    if (!(v >= 0)) return toast.error("Enter a valid amount");
    const { error } = await supabase.from("family_budgets").upsert({ family_id: family!.id, category: cat, monthly_limit: v }, { onConflict: "family_id,category" });
    if (error) return toast.error(error.message);
    setLimit("");
    invalidate();
    toast.success("Budget saved");
  }

  async function remove(id: string) {
    const { error } = await supabase.from("family_budgets").delete().eq("id", id);
    if (error) return toast.error(error.message);
    invalidate();
  }

  return (
    <div className="px-5 pt-12 pb-6 space-y-6">
      <PageHeader eyebrow="This month" title="Budgets" />
      <Card>
        <form onSubmit={save} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
          <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input inputMode="decimal" className={inputCls} placeholder={`Monthly limit (${currency})`} value={limit} onChange={(e) => setLimit(e.target.value)} />
          <button className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-semibold">Set budget</button>
        </form>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {budgets.map((b) => {
          const s = spent(b.category);
          const lim = Number(b.monthly_limit);
          const pct = lim ? Math.min(100, (s / lim) * 100) : 0;
          const tone = s > lim ? "bg-destructive" : pct > 80 ? "bg-warning" : "bg-primary";
          return (
            <Card key={b.id}>
              <div className="flex items-center justify-between">
                <p className="font-semibold">{b.category}</p>
                <button aria-label="Remove budget" onClick={() => remove(b.id)} className="text-muted-foreground"><Trash2 className="size-4" /></button>
              </div>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">{money(s, currency)} of {money(lim, currency)}</p>
              <div className="mt-3 h-2.5 rounded-full bg-muted overflow-hidden"><div className={`h-full ${tone}`} style={{ width: `${pct}%` }} /></div>
              <p className={`mt-2 text-xs ${s > lim ? "text-destructive" : "text-muted-foreground"}`}>
                {s > lim ? `Over by ${money(s - lim, currency)}` : `${money(lim - s, currency)} left`}
              </p>
            </Card>
          );
        })}
        {budgets.length === 0 && <p className="text-sm text-muted-foreground">No budgets yet. Add one above to get warnings when you overspend.</p>}
      </div>
    </div>
  );
}
