import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload, FileSpreadsheet, X, Sparkles, Copy, Search, Pencil, Trash2, Folder } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { mapSpreadsheet } from "@/lib/sheet-ai.functions";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useExpenses, useInvalidateFamilyData, money, CATEGORIES, todayIso } from "@/lib/family";
import { PageHeader, inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { SheetExplorer, FolderSelect } from "@/components/SheetExplorer";

export const Route = createFileRoute("/_authenticated/sheet")({
  head: () => ({
    meta: [
      { title: "Spreadsheet — FamilyPurse" },
      { name: "description", content: "See all family spending in a spreadsheet, download it, or import expenses from a file." },
      { property: "og:title", content: "Spreadsheet — FamilyPurse" },
      { property: "og:description", content: "See all family spending in a spreadsheet, download it, or import expenses from a file." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SheetPage,
});

const HEADERS = ["Date", "Merchant", "Category", "Spent by", "Payment", "Amount", "Notes"];

type Draft = { expense_date: string; merchant: string; category: string; spent_by: string; payment_method: string; amount: number; notes: string; error?: string; dupe?: boolean; skip?: boolean; aiNote?: string | null };

function toIsoDate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(+v)) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
  }
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); // DD/MM/YYYY
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  const d = new Date(s);
  return isNaN(+d) ? null : toIsoDate(d);
}

function SheetPage() {
  const { family, currency, members, nameOf, userId } = useFamily();
  const { data: expenses = [], isPending } = useExpenses(family?.id);
  const invalidate = useInvalidateFamilyData();
  const [month, setMonth] = useState("");
  const qc = useQueryClient();
  const [sheetName, setSheetName] = useState("");
  const [sourceFile, setSourceFile] = useState("");
  const [activeSheet, setActiveSheet] = useState("");
  const [cwd, setCwd] = useState<string | null>(null);
  const [importFolder, setImportFolder] = useState<string | null>(null);
  const { data: folders = [] } = useQuery({
    queryKey: ["sheet-folders", family?.id],
    enabled: !!family?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("family_sheet_folders").select("id,name,parent_id").eq("family_id", family!.id).order("name");
      if (error) throw error;
      return data;
    },
  });
  const refreshFiles = () => {
    qc.invalidateQueries({ queryKey: ["sheet-folders", family?.id] });
    qc.invalidateQueries({ queryKey: ["sheets", family?.id] });
  };
  const [rowSearch, setRowSearch] = useState("");
  const { data: sheets = [] } = useQuery({
    queryKey: ["sheets", family?.id],
    enabled: !!family?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("family_spreadsheets").select("*").eq("family_id", family!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [raw, setRaw] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const runAi = useServerFn(mapSpreadsheet);

  const dupKey = (date: string, amt: number, merchant: string) => `${date}|${Number(amt).toFixed(2)}|${merchant.trim().toLowerCase()}`;
  function markDupes(list: Draft[]): Draft[] {
    const existing = new Set(expenses.map((e) => dupKey(e.expense_date, Number(e.amount), e.merchant ?? "")));
    const existingLoose = new Set(expenses.map((e) => `${e.expense_date}|${Number(e.amount).toFixed(2)}`));
    const seen = new Set<string>();
    return list.map((d) => {
      if (d.error) return d;
      const k = dupKey(d.expense_date, d.amount, d.merchant);
      const loose = `${d.expense_date}|${Number(d.amount).toFixed(2)}`;
      const dupe = existing.has(k) || (!d.merchant && existingLoose.has(loose)) || seen.has(k);
      seen.add(k);
      return { ...d, dupe, skip: dupe };
    });
  }

  async function improveWithAi() {
    if (!raw) return;
    setAiBusy(true);
    try {
      const res = await runAi({ data: { headers: raw.headers, rows: raw.rows.slice(0, 300), categories: [...CATEGORIES], members: members.map((m) => m.display_name), today: todayIso() } });
      const next: Draft[] = res.rows
        .filter((r) => r.merchant || r.amount)
        .map((r) => {
          const category = CATEGORIES.find((c) => c.toLowerCase() === (r.category ?? "").toLowerCase()) ?? "Other";
          const member = members.find((m) => m.display_name.toLowerCase() === (r.spent_by ?? "").toLowerCase());
          const date = r.expense_date && /^\d{4}-\d{2}-\d{2}$/.test(r.expense_date) ? r.expense_date : "";
          const amount = Math.abs(Number(r.amount ?? 0));
          const d: Draft = { expense_date: date, merchant: (r.merchant ?? "").trim(), category, spent_by: member?.user_id ?? userId ?? "", payment_method: (r.payment_method ?? "").trim(), amount, notes: (r.notes ?? "").trim(), aiNote: r.change_note };
          if (!date) d.error = "Missing or unreadable date";
          else if (!(amount > 0)) d.error = "Amount must be more than 0";
          return d;
        });
      const mapped = res.mapping.filter((m) => m.field !== "ignore").map((m) => `${m.column} → ${m.field.replace("_", " ")}`).join(", ");
      setDrafts(markDupes(next));
      toast.success(mapped ? `AI matched columns: ${mapped}` : "AI reviewed your rows");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Smart import failed");
    } finally {
      setAiBusy(false);
    }
  }

  const countBySheet = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of expenses) { const k = e.sheet_id ?? "none"; c[k] = (c[k] ?? 0) + 1; }
    return c;
  }, [expenses]);
  const activeName = activeSheet === "none" ? "added-in-app" : sheets.find((s) => s.id === activeSheet)?.name;
  const rows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    return expenses.filter((e) =>
      (!month || e.expense_date.startsWith(month)) &&
      (!activeSheet || (activeSheet === "none" ? !e.sheet_id : e.sheet_id === activeSheet)) &&
      (!q || [e.merchant, e.category, e.notes, e.payment_method, nameOf(e.spent_by)].some((v) => (v ?? "").toLowerCase().includes(q))),
    );
  }, [expenses, month, activeSheet, rowSearch, nameOf]);
  const total = rows.reduce((s, e) => s + Number(e.amount), 0);

  function download(kind: "xlsx" | "csv") {
    const data = rows.map((e) => [e.expense_date, e.merchant ?? "", e.category, nameOf(e.spent_by), e.payment_method ?? "", Number(e.amount), e.notes ?? ""]);
    const ws = XLSX.utils.aoa_to_sheet([HEADERS, ...data, [], ["", "", "", "", "Total", total, ""]]);
    ws["!cols"] = [12, 22, 16, 14, 12, 12, 30].map((wch) => ({ wch }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses");
    const base = activeName ? activeName.replace(/[^\w\- ]+/g, "").trim() || "spreadsheet" : "family-expenses";
    XLSX.writeFile(wb, `${base}${month ? "-" + month : ""}.${kind}`, { bookType: kind });
  }

  function downloadTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([HEADERS, [todayIso(), "Big Bazaar", "Groceries", members[0]?.display_name ?? "", "UPI", 1250, "Weekly shopping"]]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses");
    XLSX.writeFile(wb, "familypurse-template.xlsx");
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setSourceFile(f.name);
    setImportFolder(cwd);
    setSheetName(f.name.replace(/\.[^.]+$/, "").slice(0, 120));
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
      const [hdr = [], ...body] = grid;
      setRaw({ headers: hdr.map((h) => String(h).slice(0, 200)), rows: body.filter((r) => r.some((c) => String(c).trim())).map((r) => r.map((c) => String(c).slice(0, 500))) });
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const pick = (r: Record<string, unknown>, ...keys: string[]) => {
        const k = Object.keys(r).find((x) => keys.includes(x.trim().toLowerCase()));
        return k ? r[k] : "";
      };
      const parsed: Draft[] = raw
        .map((r) => {
          const amt = Number(String(pick(r, "amount", "total", "price", "cost")).replace(/[^\d.-]/g, ""));
          const date = toIsoDate(pick(r, "date", "expense date", "day"));
          const catIn = String(pick(r, "category", "type")).trim();
          const category = CATEGORIES.find((c) => c.toLowerCase() === catIn.toLowerCase()) ?? "Other";
          const who = String(pick(r, "spent by", "paid by", "member", "who")).trim().toLowerCase();
          const member = members.find((m) => m.display_name.toLowerCase() === who);
          const d: Draft = {
            expense_date: date ?? "",
            merchant: String(pick(r, "merchant", "shop", "store", "description", "item")).trim(),
            category,
            spent_by: member?.user_id ?? userId ?? "",
            payment_method: String(pick(r, "payment", "payment method", "mode")).trim(),
            amount: amt,
            notes: String(pick(r, "notes", "note", "remarks")).trim(),
          };
          if (!date) d.error = "Missing or unreadable date";
          else if (!(amt > 0)) d.error = "Amount must be more than 0";
          return d;
        })
        .filter((d) => d.merchant || d.amount);
      if (!parsed.length) toast.error("No rows found. Use the template for the right columns.");
      else setDrafts(markDupes(parsed));
    } catch {
      toast.error("Couldn't read that file. Try an .xlsx or .csv file.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function importRows() {
    if (!drafts || !family || !userId) return;
    const good = drafts.filter((d) => !d.error && !d.skip);
    if (!good.length) return;
    const name = sheetName.trim();
    if (!name) return toast.error("Give this spreadsheet a name first.");
    setSaving(true);
    const { data: sheetRow, error: sErr } = await supabase
      .from("family_spreadsheets")
      .insert({ family_id: family.id, name, source_file: sourceFile || null, created_by: userId, folder_id: importFolder })
      .select()
      .single();
    if (sErr || !sheetRow) {
      setSaving(false);
      return toast.error(sErr?.message ?? "Couldn't save spreadsheet");
    }
    const { error } = await supabase.from("household_expenses").insert(
      good.map((d) => ({
        family_id: family.id,
        created_by: userId,
        spent_by: d.spent_by,
        amount: d.amount,
        merchant: d.merchant || null,
        category: d.category,
        expense_date: d.expense_date,
        payment_method: d.payment_method || null,
        notes: d.notes || null,
        sheet_id: sheetRow.id,
      })),
    );
    setSaving(false);
    if (error) {
      await supabase.from("family_spreadsheets").delete().eq("id", sheetRow.id);
      return toast.error(error.message);
    }
    toast.success(`Added ${good.length} expense${good.length > 1 ? "s" : ""} to “${name}”`);
    setDrafts(null);
    setActiveSheet(sheetRow.id);
    invalidate();
    refreshFiles();
  }

  async function renameSheet(id: string, current: string) {
    const name = window.prompt("Rename spreadsheet", current)?.trim();
    if (!name || name === current) return;
    const { error } = await supabase.from("family_spreadsheets").update({ name: name.slice(0, 120) }).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["sheets", family?.id] });
  }

  async function deleteSheet(id: string, name: string) {
    const withRows = window.confirm(`Delete “${name}”?\n\nOK = also delete its ${countBySheet[id] ?? 0} expenses.\nCancel = keep everything.`);
    if (!withRows) return;
    const { error: e1 } = await supabase.from("household_expenses").delete().eq("sheet_id", id);
    if (e1) return toast.error(e1.message);
    const { error } = await supabase.from("family_spreadsheets").delete().eq("id", id);
    if (error) return toast.error(error.message);
    if (activeSheet === id) setActiveSheet("");
    invalidate();
    qc.invalidateQueries({ queryKey: ["sheets", family?.id] });
    toast.success("Spreadsheet deleted");
  }

  const updateDraft = (i: number, patch: Partial<Draft>) =>
    setDrafts((ds) => ds && ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  return (
    <div className="px-5 pt-12 pb-6 space-y-5">
      <PageHeader
        eyebrow={`${rows.length} rows · ${money(total, currency)}`}
        title="Spreadsheet"
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => download("xlsx")}><Download className="size-3.5" /> Excel</Button>
            <Button size="sm" variant="outline" onClick={() => download("csv")}><Download className="size-3.5" /> CSV</Button>
            <Button size="sm" onClick={() => fileRef.current?.click()}><Upload className="size-3.5" /> Import</Button>
          </div>
        }
      />
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      {drafts && (
        <section className="rounded-2xl bg-card ring-1 ring-primary/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5">
              <h2 className="font-semibold">Check before adding</h2>
              <p className="text-xs text-muted-foreground">
                {drafts.filter((d) => !d.error && !d.skip).length} to add · {drafts.filter((d) => d.dupe).length} possible duplicates · {drafts.filter((d) => d.error).length} with problems (skipped)
              </p>
              <label className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Save in</span>
                <FolderSelect folders={folders} value={importFolder} onChange={setImportFolder} className="w-44" />
                <span className="text-muted-foreground">as</span>
                <input className={`${inputCls} py-1 text-xs w-56`} maxLength={120} value={sheetName} onChange={(e) => setSheetName(e.target.value)} placeholder="e.g. Diwali shopping 2026" />
              </label>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={aiBusy || !raw} onClick={improveWithAi}>
                <Sparkles className="size-3.5" /> {aiBusy ? "Checking…" : "Fix with AI"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDrafts(null)}><X className="size-3.5" /> Cancel</Button>
              <Button size="sm" disabled={saving || !drafts.some((d) => !d.error && !d.skip)} onClick={importRows}>
                {saving ? "Adding…" : "Add to expenses"}
              </Button>
            </div>
          </div>
          <div className="overflow-auto max-h-96 rounded-lg ring-1 ring-border">
            <table className="w-full text-xs">
              <thead className="bg-muted sticky top-0">
                <tr>{["Date", "Merchant", "Category", "Spent by", "Amount", "Status"].map((h) => <th key={h} className="px-2 py-2 text-left font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {drafts.map((d, i) => (
                  <tr key={i} className={`border-t border-border ${d.error ? "bg-destructive/10" : d.dupe ? "bg-muted/60" : ""} ${d.skip ? "opacity-60" : ""}`}>
                    <td className="px-2 py-1">{d.expense_date || "—"}</td>
                    <td className="px-2 py-1">{d.merchant || "—"}</td>
                    <td className="px-2 py-1">
                      <select className={`${inputCls} py-1 text-xs`} value={d.category} onChange={(e) => updateDraft(i, { category: e.target.value })}>
                        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1">
                      <select className={`${inputCls} py-1 text-xs`} value={d.spent_by} onChange={(e) => updateDraft(i, { spent_by: e.target.value })}>
                        {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1 tabular-nums">{d.amount ? money(d.amount, currency) : "—"}</td>
                    <td className="px-2 py-1 space-y-1">
                      {d.error ? (
                        <span className="text-destructive">{d.error}</span>
                      ) : d.dupe ? (
                        <label className="flex items-center gap-1.5 whitespace-nowrap">
                          <Copy className="size-3 text-muted-foreground" />
                          <span>Already added?</span>
                          <input type="checkbox" checked={!d.skip} onChange={(e) => updateDraft(i, { skip: !e.target.checked })} />
                          <span className="text-muted-foreground">add anyway</span>
                        </label>
                      ) : (
                        <span className="text-muted-foreground">Ready</span>
                      )}
                      {d.aiNote && <div className="flex items-start gap-1 text-primary"><Sparkles className="size-3 mt-0.5 shrink-0" />{d.aiNote}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {family && userId && (
        <SheetExplorer
          familyId={family.id}
          userId={userId}
          folders={folders}
          sheets={sheets}
          counts={countBySheet}
          totalCount={expenses.length}
          cwd={cwd}
          setCwd={setCwd}
          activeSheet={activeSheet}
          setActiveSheet={setActiveSheet}
          onRenameSheet={renameSheet}
          onDeleteSheet={deleteSheet}
          refresh={refreshFiles}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input type="month" className={`${inputCls} w-auto`} value={month} onChange={(e) => setMonth(e.target.value)} />
        {month && <button className="text-xs text-muted-foreground underline" onClick={() => setMonth("")}>Show all months</button>}
        <div className="relative">
          <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className={`${inputCls} pl-8 w-52`} placeholder="Search rows…" value={rowSearch} onChange={(e) => setRowSearch(e.target.value)} />
        </div>
        <button className="ml-auto inline-flex items-center gap-1 text-xs text-primary" onClick={downloadTemplate}>
          <FileSpreadsheet className="size-3.5" /> Download import template
        </button>
      </div>

      <div className="overflow-auto rounded-2xl bg-card ring-1 ring-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 sticky top-0">
            <tr>
              <th className="w-10 px-2 py-2 text-muted-foreground font-normal">#</th>
              {HEADERS.map((h) => <th key={h} className={`px-3 py-2 font-medium ${h === "Amount" ? "text-right" : "text-left"}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No expenses yet. Import a spreadsheet to get started.</td></tr>
            ) : (
              rows.map((e, i) => (
                <tr key={e.id} className="border-t border-border hover:bg-muted/40">
                  <td className="px-2 py-2 text-center text-xs text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{e.expense_date}</td>
                  <td className="px-3 py-2">{e.merchant ?? "—"}</td>
                  <td className="px-3 py-2">{e.category}</td>
                  <td className="px-3 py-2">{nameOf(e.spent_by)}</td>
                  <td className="px-3 py-2">{e.payment_method ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(e.amount, currency)}</td>
                  <td className="px-3 py-2 text-muted-foreground max-w-60 truncate">{e.notes ?? ""}</td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-border font-semibold bg-muted/40">
                <td colSpan={6} className="px-3 py-2 text-right">Total</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(total, currency)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
