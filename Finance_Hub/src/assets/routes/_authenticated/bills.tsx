import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Trash2, Pause, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useBills, money, CATEGORIES, todayIso, advanceDue, daysUntil, useInvalidateFamilyData } from "@/lib/family";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/bills")({
  head: () => ({
    meta: [
      { title: "Recurring bills — FamilyPurse" },
      { name: "description", content: "Rent, EMIs and utility bills with due-date reminders." },
      { property: "og:title", content: "Recurring bills — FamilyPurse" },
      { property: "og:description", content: "Rent, EMIs and utility bills with due-date reminders." },
    ],
  }),
  component: BillsPage,
});

function BillsPage() {
  const { family, currency, userId } = useFamily();
  const { data: bills = [] } = useBills(family?.id);
  const invalidate = useInvalidateFamilyData();
  const [f, setF] = useState({ name: "", amount: "", category: "Bills & Utilities", frequency: "monthly", next_due: todayIso(), auto_post: false });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("recurring_bills").insert({ family_id: family!.id, name: f.name, amount: parseFloat(f.amount) || 0, category: f.category, frequency: f.frequency, next_due: f.next_due, auto_post: f.auto_post });
    if (error) return toast.error(error.message);
    setF({ ...f, name: "", amount: "" });
    invalidate();
    toast.success(f.auto_post ? "Bill added — it will auto-save when due" : "Bill added");
  }

  async function markPaid(b: (typeof bills)[number]) {
    const { error } = await supabase.from("household_expenses").insert({
      family_id: family!.id, created_by: userId!, spent_by: userId!, amount: b.amount, merchant: b.name,
      category: b.category, expense_date: todayIso(), notes: "Recurring bill",
    });
    if (error) return toast.error(error.message);
    await supabase.from("recurring_bills").update({ next_due: advanceDue(b.next_due, b.frequency) }).eq("id", b.id);
    invalidate();
    toast.success(`${b.name} paid and added to expenses`);
  }

  async function toggle(id: string, active: boolean) {
    await supabase.from("recurring_bills").update({ active }).eq("id", id);
    invalidate();
  }
  async function remove(id: string) {
    if (!confirm("Delete this bill?")) return;
    await supabase.from("recurring_bills").delete().eq("id", id);
    invalidate();
  }

  const monthly = bills.filter((b) => b.active).reduce((s, b) => s + Number(b.amount) * (b.frequency === "weekly" ? 4.33 : b.frequency === "yearly" ? 1 / 12 : 1), 0);

  return (
    <div className="px-5 pt-12 pb-6 space-y-6">
      <PageHeader eyebrow={`About ${money(monthly, currency)} / month`} title="Recurring bills" />
      <Card>
        <form onSubmit={add} className="grid gap-2 md:grid-cols-6">
          <input required className={`${inputCls} md:col-span-2`} placeholder="Name (e.g. Electricity)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input required inputMode="decimal" className={inputCls} placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <select className={inputCls} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })}>
            <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
          </select>
          <input type="date" className={inputCls} value={f.next_due} onChange={(e) => setF({ ...f, next_due: e.target.value })} />
          <button className="rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold">Add</button>
          <select className={`${inputCls} md:col-span-2`} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <label className="md:col-span-4 inline-flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={f.auto_post} onChange={(e) => setF({ ...f, auto_post: e.target.checked })} className="size-4 accent-primary" />
            Auto-save as an expense on every due date
          </label>
        </form>
      </Card>
      <ul className="space-y-2">
        {bills.map((b) => {
          const d = daysUntil(b.next_due);
          const status = !b.active ? "Paused" : d < 0 ? `Overdue ${-d}d` : d === 0 ? "Due today" : `Due in ${d}d`;
          const tone = !b.active ? "text-muted-foreground" : d < 0 ? "text-destructive" : d <= 3 ? "text-warning" : "text-muted-foreground";
          return (
            <li key={b.id} className={`flex items-center gap-3 rounded-2xl bg-card/80 ring-1 ring-border px-4 py-3 ${b.active ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{b.name} <span className="font-normal text-muted-foreground">· {money(b.amount, currency)} {b.frequency}</span></p>
                <p className={`text-xs mt-0.5 ${tone}`}>{status} · {new Date(b.next_due).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {b.category}</p>
              </div>
              {b.active && <button onClick={() => markPaid(b)} className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold"><Check className="size-3.5" /> Paid</button>}
              <button aria-label={b.active ? "Pause" : "Resume"} onClick={() => toggle(b.id, !b.active)} className="text-muted-foreground">{b.active ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
              <button aria-label="Delete" onClick={() => remove(b.id)} className="text-muted-foreground"><Trash2 className="size-4" /></button>
            </li>
          );
        })}
        {bills.length === 0 && <p className="text-sm text-muted-foreground">Add rent, EMIs, school fees or utility bills to get reminders on your home screen.</p>}
      </ul>
    </div>
  );
}
