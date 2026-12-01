import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, FileUp, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { scanBill } from "@/lib/bill-scan.functions";
import { CATEGORIES, PAYMENT_METHODS, todayIso, useFamily, type HouseholdExpense } from "@/lib/family";
import { Field, inputCls } from "@/components/ui-bits";

type Item = { name: string; qty: number | null; price: number | null };

export type ExpenseDraft = {
  amount: string;
  merchant: string;
  category: string;
  expense_date: string;
  payment_method: string;
  notes: string;
  spent_by: string;
  items: Item[];
  receipt_path: string | null;
};

export function draftFrom(e?: HouseholdExpense | null, userId?: string): ExpenseDraft {
  return {
    amount: e ? String(e.amount) : "",
    merchant: e?.merchant ?? "",
    category: e?.category ?? "Groceries",
    expense_date: e?.expense_date ?? todayIso(),
    payment_method: e?.payment_method ?? "",
    notes: e?.notes ?? "",
    spent_by: e?.spent_by ?? userId ?? "",
    items: (Array.isArray(e?.items) ? (e!.items as Item[]) : []) ?? [],
    receipt_path: e?.receipt_path ?? null,
  };
}

async function fileToDataUrl(file: File): Promise<string> {
  // Downscale large photos so uploads stay quick.
  if (file.type.startsWith("image/") && file.size > 1_500_000) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  }
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

export function ExpenseForm({
  initial,
  showScanner,
  submitLabel,
  onSubmit,
}: {
  initial: ExpenseDraft;
  showScanner: boolean;
  submitLabel: string;
  onSubmit: (d: ExpenseDraft) => Promise<void>;
}) {
  const { members, currency, userId } = useFamily();
  const [d, setD] = useState<ExpenseDraft>(initial);
  const [scanning, setScanning] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [filled, setFilled] = useState(false);
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scan = useServerFn(scanBill);
  const set = <K extends keyof ExpenseDraft>(k: K, v: ExpenseDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  async function handleFile(file?: File) {
    if (!file) return;
    if (file.size > 10_000_000) return toast.error("File is too large (max 10 MB).");
    setScanning(true);
    setFilled(false);
    try {
      const dataUrl = await fileToDataUrl(file);
      if (file.type.startsWith("image/")) setPreview(dataUrl);
      else setPreview(null);

      // Save the bill image in storage alongside the expense.
      const ext = file.type === "application/pdf" ? "pdf" : dataUrl.startsWith("data:image/jpeg") ? "jpg" : (file.name.split(".").pop() || "jpg");
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const blob = await (await fetch(dataUrl)).blob();
      const up = await supabase.storage.from("receipts").upload(path, blob, { contentType: blob.type });
      if (!up.error) set("receipt_path", path);

      const r = await scan({ data: { dataUrl } });
      setD((p) => ({
        ...p,
        amount: r.amount != null ? String(r.amount) : p.amount,
        merchant: r.merchant ?? p.merchant,
        category: r.category && (CATEGORIES as readonly string[]).includes(r.category) ? r.category : p.category,
        expense_date: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : p.expense_date,
        payment_method: r.payment_method && (PAYMENT_METHODS as readonly string[]).includes(r.payment_method) ? r.payment_method : p.payment_method,
        notes: [r.notes, r.tax ? `Tax: ${r.tax}` : null].filter(Boolean).join(" · ") || p.notes,
        items: r.items?.length ? r.items : p.items,
      }));
      setFilled(true);
      toast.success("Bill read! Check the details below.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read the bill.");
    } finally {
      setScanning(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseFloat(d.amount);
    if (!(amt >= 0)) return toast.error("Enter a valid amount.");
    setSaving(true);
    try {
      await onSubmit(d);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {showScanner && (
        <div className="rounded-3xl bg-primary/10 ring-1 ring-primary/40 p-5">
          <div className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-primary" /> Scan a bill</div>
          <p className="mt-1 text-xs text-muted-foreground">Take a photo or upload an image/PDF — we'll fill in the shop, amount, date, category and items.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" disabled={scanning} onClick={() => camRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground py-3 text-sm font-semibold disabled:opacity-60">
              <Camera className="size-4" /> Take photo
            </button>
            <button type="button" disabled={scanning} onClick={() => fileRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-card ring-1 ring-border py-3 text-sm font-semibold disabled:opacity-60">
              <FileUp className="size-4" /> Upload file
            </button>
          </div>
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
          {(scanning || preview) && (
            <div className="mt-4 flex items-center gap-3">
              {preview && <img src={preview} alt="Bill" className="h-20 w-16 object-cover rounded-lg ring-1 ring-border" />}
              {scanning ? (
                <span className="inline-flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin text-primary" /> Reading your bill… this can take a few seconds</span>
              ) : filled ? (
                <span className="text-sm text-primary">Details filled in — please review.</span>
              ) : null}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Field label={`Amount (${currency})`}>
          <input required inputMode="decimal" className={`${inputCls} text-lg font-semibold`} value={d.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0" />
        </Field>
        <Field label="Shop / paid to">
          <input className={inputCls} value={d.merchant} onChange={(e) => set("merchant", e.target.value)} placeholder="e.g. Big Bazaar" />
        </Field>
        <Field label="Category">
          <select className={inputCls} value={d.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className={inputCls} value={d.expense_date} onChange={(e) => set("expense_date", e.target.value)} />
        </Field>
        <Field label="Spent by">
          <select className={inputCls} value={d.spent_by} onChange={(e) => set("spent_by", e.target.value)}>
            {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
          </select>
        </Field>
        <Field label="Paid with">
          <select className={inputCls} value={d.payment_method} onChange={(e) => set("payment_method", e.target.value)}>
            <option value="">—</option>
            {PAYMENT_METHODS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Notes">
        <textarea rows={2} className={inputCls} value={d.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>

      {d.items.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Items on the bill</span>
            <button type="button" onClick={() => set("items", [])} className="text-xs text-muted-foreground inline-flex items-center gap-1"><X className="size-3" /> Clear</button>
          </div>
          <ul className="mt-2 divide-y divide-border rounded-2xl bg-card/80 ring-1 ring-border">
            {d.items.map((it, i) => (
              <li key={i} className="flex items-center gap-2 px-3 py-2 text-sm">
                <span className="flex-1 truncate">{it.name}</span>
                {it.qty != null && <span className="text-muted-foreground text-xs">×{it.qty}</span>}
                <span className="tabular-nums w-20 text-right">{it.price ?? ""}</span>
                <button type="button" aria-label="Remove item" onClick={() => set("items", d.items.filter((_, j) => j !== i))} className="text-muted-foreground"><Trash2 className="size-3.5" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button disabled={saving || scanning} className="w-full rounded-2xl bg-primary text-primary-foreground py-3.5 text-sm font-semibold disabled:opacity-60">
        {saving ? <Loader2 className="size-4 animate-spin mx-auto" /> : submitLabel}
      </button>
    </form>
  );
}
