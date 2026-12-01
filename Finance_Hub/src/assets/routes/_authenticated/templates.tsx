import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Pencil, Zap, ZapOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  useFamily, useBills, money, CATEGORIES, todayIso, daysUntil, useInvalidateFamilyData,
  type RecurringBill,
} from "@/lib/family";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/templates")({
  head: () => ({
    meta: [
      { title: "Bill templates — FamilyPurse" },
      { name: "description", content: "Fill a recurring bill once and it saves itself as an expense when due." },
      { property: "og:title", content: "Bill templates — FamilyPurse" },
      { property: "og:description", content: "Fill a recurring bill once and it saves itself as an expense when due." },
    ],
  }),
  component: TemplatesPage,
});

const emptyForm = {
  name: "", amount: "", category: "Bills & Utilities", frequency: "monthly",
  next_due: todayIso(), spent_by: "", auto_post: true,
};

function TemplatesPage() {
  const { family, currency, members, userId } = useFamily();
  const { data: bills = [] } = useBills(family?.id);
  const invalidate = useInvalidateFamilyData();
  const [f, setF] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);

  function startEdit(b: RecurringBill) {
    setEditing(b.id);
    setF({
      name: b.name, amount: String(b.amount), category: b.category, frequency: b.frequency,
      next_due: b.next_due, spent_by: b.spent_by ?? "", auto_post: b.auto_post,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      name: f.name.trim(),
      amount: parseFloat(f.amount) || 0,
      category: f.category,
      frequency: f.frequency,
      next_due: f.next_due,
      spent_by: f.spent_by || null,
      auto_post: f.auto_post,
    };
    if (!payload.name) return toast.error("Give the template a name");
    const { error } = editing
      ? await supabase.from("recurring_bills").update(payload).eq("id", editing)
      : await supabase.from("recurring_bills").insert({ ...payload, family_id: family!.id });
    if (error) return toast.error(error.message);
    setF(emptyForm);
    setEditing(null);
    invalidate();
    toast.success(editing ? "Template updated" : "Template saved — it will post itself when due");
  }

  async function toggleAuto(b: RecurringBill) {
    await supabase.from("recurring_bills").update({ auto_post: !b.auto_post }).eq("id", b.id);
    invalidate();
    toast.success(b.auto_post ? `${b.name} will no longer auto-save` : `${b.name} will auto-save when due`);
  }

  async function remove(id: string) {
    if (!confirm("Delete this template? Expenses already saved stay.")) return;
    await supabase.from("recurring_bills").delete().eq("id", id);
    invalidate();
  }

  const autoCount = bills.filter((b) => b.active && b.auto_post).length;

  return (
    <div className="px-5 pt-12 pb-6 space-y-6">
      <PageHeader
        eyebrow={autoCount ? `${autoCount} template${autoCount === 1 ? "" : "s"} auto-saving` : "Set it once, forget it"}
        title="Bill templates"
      />

      <Card>
        <p className="text-xs text-muted-foreground mb-3">
          Fill in a recurring bill once — rent, school fees, subscriptions. With <b>auto-save</b> on, it adds itself to your expenses on every due date.
        </p>
        <form onSubmit={save} className="grid gap-2 md:grid-cols-4">
          <input required className={`${inputCls} md:col-span-2`} placeholder="Name (e.g. Rent, Netflix, School fees)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input required inputMode="decimal" className={inputCls} placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <select className={inputCls} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })}>
            <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
          </select>
          <select className={`${inputCls} md:col-span-2`} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <label className="text-xs text-muted-foreground self-center">First due</label>
          <input type="date" required className={inputCls} value={f.next_due} onChange={(e) => setF({ ...f, next_due: e.target.value })} />
          <select className={`${inputCls} md:col-span-2`} value={f.spent_by} onChange={(e) => setF({ ...f, spent_by: e.target.value })}>
            <option value="">Paid by: whoever is logged in</option>
            {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}{m.user_id === userId ? " (you)" : ""}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setF({ ...f, auto_post: !f.auto_post })}
            className={`md:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 ${f.auto_post ? "bg-primary text-primary-foreground ring-primary/40" : "bg-muted/40 text-muted-foreground ring-border"}`}
          >
            {f.auto_post ? <Zap className="size-4" /> : <ZapOff className="size-4" />}
            Auto-save as expense {f.auto_post ? "on" : "off"}
          </button>
          <div className="flex gap-2 md:col-span-4">
            <button className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-semibold">{editing ? "Save changes" : "Save template"}</button>
            {editing && <button type="button" onClick={() => { setEditing(null); setF(emptyForm); }} className="rounded-xl bg-muted/60 px-4 py-2.5 text-sm font-medium">Cancel</button>}
          </div>
        </form>
      </Card>

      <ul className="space-y-2">
        {bills.map((b) => {
          const d = daysUntil(b.next_due);
          const status = !b.active ? "Paused" : d < 0 ? `Overdue ${-d}d` : d === 0 ? "Due today" : `Due in ${d}d`;
          const tone = !b.active ? "text-muted-foreground" : d < 0 ? "text-destructive" : d <= 3 ? "text-warning" : "text-muted-foreground";
          return (
            <li key={b.id} className={`flex items-center gap-3 rounded-2xl bg-card/80 ring-1 ring-border px-4 py-3 ${b.active ? "" : "opacity-60"}`}>
              <span className={`size-10 shrink-0 rounded-2xl grid place-items-center ring-1 ${b.auto_post && b.active ? "bg-primary/15 ring-primary/30 text-primary" : "bg-muted/40 ring-border text-muted-foreground"}`}>
                {b.auto_post ? <Zap className="size-4.5" /> : <ZapOff className="size-4.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">
                  {b.name} <span className="font-normal text-muted-foreground">· {money(b.amount, currency)} {b.frequency}</span>
                </p>
                <p className={`text-xs mt-0.5 ${tone}`}>
                  {status} · {new Date(b.next_due).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {b.category}
                  {b.auto_post ? " · auto-saves" : " · manual"}
                </p>
              </div>
              <button
                onClick={() => toggleAuto(b)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${b.auto_post ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground"}`}
              >
                {b.auto_post ? <Zap className="size-3.5" /> : <ZapOff className="size-3.5" />}
                {b.auto_post ? "Auto" : "Manual"}
              </button>
              <button aria-label="Edit" onClick={() => startEdit(b)} className="text-muted-foreground"><Pencil className="size-4" /></button>
              <button aria-label="Delete" onClick={() => remove(b.id)} className="text-muted-foreground"><Trash2 className="size-4" /></button>
            </li>
          );
        })}
        {bills.length === 0 && (
          <p className="text-sm text-muted-foreground">No templates yet. Save your rent or a subscription above and it will add itself to expenses on every due date.</p>
        )}
      </ul>
    </div>
  );
}
