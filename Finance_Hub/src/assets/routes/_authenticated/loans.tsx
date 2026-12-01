import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Trash2, Pause, Play, Landmark, CreditCard, HeartPulse, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  useFamily, useObligations, money, todayIso, advanceDue, daysUntil, useInvalidateFamilyData,
  type Obligation,
} from "@/lib/family";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/loans")({
  head: () => ({
    meta: [
      { title: "Loans, EMIs & insurance — FamilyPurse" },
      { name: "description", content: "Track loans, EMIs and health insurance with due-date reminders." },
      { property: "og:title", content: "Loans, EMIs & insurance — FamilyPurse" },
      { property: "og:description", content: "Track loans, EMIs and health insurance with due-date reminders." },
    ],
  }),
  component: LoansPage,
});

const KINDS = [
  { value: "loan", label: "Loan", icon: Landmark },
  { value: "emi", label: "EMI", icon: CreditCard },
  { value: "insurance", label: "Insurance", icon: HeartPulse },
] as const;

const FREQUENCIES = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Every 3 months" },
  { value: "half_yearly", label: "Every 6 months" },
  { value: "yearly", label: "Yearly" },
] as const;

const freqLabel = (f: string) => FREQUENCIES.find((x) => x.value === f)?.label ?? f;
const kindMeta = (k: string) => KINDS.find((x) => x.value === k) ?? KINDS[0];

const emptyForm = {
  kind: "emi", name: "", provider: "", total_amount: "", installment_amount: "",
  frequency: "monthly", next_due: todayIso(), end_date: "", remaining_installments: "", notes: "",
};

function LoansPage() {
  const { family, currency, userId } = useFamily();
  const { data: items = [] } = useObligations(family?.id);
  const invalidate = useInvalidateFamilyData();
  const [f, setF] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);

  function startEdit(o: Obligation) {
    setEditing(o.id);
    setF({
      kind: o.kind, name: o.name, provider: o.provider ?? "",
      total_amount: o.total_amount != null ? String(o.total_amount) : "",
      installment_amount: String(o.installment_amount),
      frequency: o.frequency, next_due: o.next_due, end_date: o.end_date ?? "",
      remaining_installments: o.remaining_installments != null ? String(o.remaining_installments) : "",
      notes: o.notes ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      kind: f.kind,
      name: f.name.trim(),
      provider: f.provider.trim() || null,
      total_amount: f.total_amount ? parseFloat(f.total_amount) : null,
      installment_amount: parseFloat(f.installment_amount) || 0,
      frequency: f.frequency,
      next_due: f.next_due,
      end_date: f.end_date || null,
      remaining_installments: f.remaining_installments ? parseInt(f.remaining_installments, 10) : null,
      notes: f.notes.trim() || null,
    };
    if (!payload.name) return toast.error("Give it a name");
    const { error } = editing
      ? await supabase.from("family_obligations").update(payload).eq("id", editing)
      : await supabase.from("family_obligations").insert({ ...payload, family_id: family!.id, created_by: userId! });
    if (error) return toast.error(error.message);
    setF(emptyForm);
    setEditing(null);
    invalidate();
    toast.success(editing ? "Updated" : "Added");
  }

  async function markPaid(o: Obligation) {
    const category = o.kind === "insurance" ? "Health & Medical" : "EMI & Loans";
    const { error } = await supabase.from("household_expenses").insert({
      family_id: family!.id, created_by: userId!, spent_by: userId!, amount: o.installment_amount,
      merchant: o.provider ? `${o.name} (${o.provider})` : o.name,
      category, expense_date: todayIso(), notes: `${kindMeta(o.kind).label} payment`,
    });
    if (error) return toast.error(error.message);
    const left = o.remaining_installments != null ? o.remaining_installments - 1 : null;
    const done = left != null && left <= 0;
    await supabase.from("family_obligations").update({
      next_due: done ? o.next_due : advanceDue(o.next_due, o.frequency),
      remaining_installments: left,
      active: done ? false : o.active,
    }).eq("id", o.id);
    invalidate();
    toast.success(done ? `${o.name} fully paid — nice!` : `${o.name} paid and added to expenses`);
  }

  async function toggle(id: string, active: boolean) {
    await supabase.from("family_obligations").update({ active }).eq("id", id);
    invalidate();
  }
  async function remove(id: string) {
    if (!confirm("Delete this? Its history in expenses stays.")) return;
    await supabase.from("family_obligations").delete().eq("id", id);
    invalidate();
  }

  const active = items.filter((o) => o.active);
  const monthlyCost = active.reduce(
    (s, o) => s + Number(o.installment_amount) * (o.frequency === "quarterly" ? 1 / 3 : o.frequency === "half_yearly" ? 1 / 6 : o.frequency === "yearly" ? 1 / 12 : 1), 0);
  const totalOutstanding = active.reduce((s, o) => {
    if (o.remaining_installments != null) return s + Number(o.installment_amount) * o.remaining_installments;
    return s + (o.total_amount != null ? Number(o.total_amount) : 0);
  }, 0);

  return (
    <div className="px-5 pt-12 pb-6 space-y-6">
      <PageHeader
        eyebrow={active.length ? `About ${money(monthlyCost, currency)} / month${totalOutstanding ? ` · ${money(totalOutstanding, currency)} left` : ""}` : "Stay on top of payments"}
        title="Loans, EMIs & insurance"
      />

      <Card>
        <form onSubmit={save} className="grid gap-2 md:grid-cols-4">
          <div className="flex gap-1.5 md:col-span-4">
            {KINDS.map((k) => {
              const Icon = k.icon;
              const on = f.kind === k.value;
              return (
                <button key={k.value} type="button" onClick={() => setF({ ...f, kind: k.value })}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 ${on ? "bg-primary text-primary-foreground ring-primary/40" : "bg-muted/40 text-muted-foreground ring-border"}`}>
                  <Icon className="size-4" /> {k.label}
                </button>
              );
            })}
          </div>
          <input required className={`${inputCls} md:col-span-2`} placeholder="Name (e.g. Home loan, Car EMI, Health cover)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={inputCls} placeholder="Bank / insurer (optional)" value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} />
          <input required inputMode="decimal" className={inputCls} placeholder={f.kind === "insurance" ? "Premium amount" : "EMI amount"} value={f.installment_amount} onChange={(e) => setF({ ...f, installment_amount: e.target.value })} />
          <input inputMode="decimal" className={inputCls} placeholder="Total amount (optional)" value={f.total_amount} onChange={(e) => setF({ ...f, total_amount: e.target.value })} />
          <select className={inputCls} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })}>
            {FREQUENCIES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
          </select>
          <label className="text-xs text-muted-foreground self-center">Next due</label>
          <input type="date" required className={inputCls} value={f.next_due} onChange={(e) => setF({ ...f, next_due: e.target.value })} />
          <input inputMode="numeric" className={inputCls} placeholder="Installments left (optional)" value={f.remaining_installments} onChange={(e) => setF({ ...f, remaining_installments: e.target.value })} />
          <label className="text-xs text-muted-foreground self-center">Ends</label>
          <input type="date" className={inputCls} value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} />
          <input className={`${inputCls} md:col-span-2`} placeholder="Notes (optional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <div className="flex gap-2 md:col-span-4">
            <button className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-semibold">{editing ? "Save changes" : "Add"}</button>
            {editing && <button type="button" onClick={() => { setEditing(null); setF(emptyForm); }} className="rounded-xl bg-muted/60 px-4 py-2.5 text-sm font-medium">Cancel</button>}
          </div>
        </form>
      </Card>

      <ul className="space-y-2">
        {items.map((o) => {
          const d = daysUntil(o.next_due);
          const status = !o.active ? "Done / paused" : d < 0 ? `Overdue ${-d}d` : d === 0 ? "Due today" : `Due in ${d}d`;
          const tone = !o.active ? "text-muted-foreground" : d < 0 ? "text-destructive" : d <= 3 ? "text-warning" : "text-muted-foreground";
          const Icon = kindMeta(o.kind).icon;
          return (
            <li key={o.id} className={`flex items-center gap-3 rounded-2xl bg-card/80 ring-1 ring-border px-4 py-3 ${o.active ? "" : "opacity-60"}`}>
              <span className="size-10 shrink-0 rounded-2xl bg-primary/15 ring-1 ring-primary/30 grid place-items-center text-primary"><Icon className="size-4.5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">
                  {o.name} <span className="font-normal text-muted-foreground">· {money(o.installment_amount, currency)} · {freqLabel(o.frequency).toLowerCase()}</span>
                </p>
                <p className={`text-xs mt-0.5 ${tone}`}>
                  {status} · {new Date(o.next_due).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                  {o.provider ? ` · ${o.provider}` : ""}
                  {o.remaining_installments != null ? ` · ${o.remaining_installments} left` : ""}
                </p>
              </div>
              {o.active && (
                <button onClick={() => markPaid(o)} className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold">
                  <Check className="size-3.5" /> Paid
                </button>
              )}
              <button aria-label="Edit" onClick={() => startEdit(o)} className="text-muted-foreground"><Pencil className="size-4" /></button>
              <button aria-label={o.active ? "Pause" : "Resume"} onClick={() => toggle(o.id, !o.active)} className="text-muted-foreground">{o.active ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
              <button aria-label="Delete" onClick={() => remove(o.id)} className="text-muted-foreground"><Trash2 className="size-4" /></button>
            </li>
          );
        })}
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">Add a home loan, car EMI or health insurance premium and we'll remind you before every due date.</p>
        )}
      </ul>
    </div>
  );
}
