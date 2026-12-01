import { useState } from "react";
import { ChevronRight, FileSpreadsheet, Folder, FolderPlus, Home, Pencil, Search, Trash2, FolderInput } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";

export type SheetFolder = { id: string; name: string; parent_id: string | null };
export type NamedSheet = { id: string; name: string; folder_id: string | null };

export function folderPath(folders: SheetFolder[], id: string | null): SheetFolder[] {
  const out: SheetFolder[] = [];
  let cur = folders.find((f) => f.id === id);
  while (cur && out.length < 50) {
    out.unshift(cur);
    cur = folders.find((f) => f.id === cur!.parent_id);
  }
  return out;
}

export const folderLabel = (folders: SheetFolder[], id: string | null) =>
  ["Home", ...folderPath(folders, id).map((f) => f.name)].join(" / ");

export function FolderSelect({ folders, value, onChange, className = "" }: { folders: SheetFolder[]; value: string | null; onChange: (v: string | null) => void; className?: string }) {
  const opts = [{ id: "", label: "Home" }, ...folders.map((f) => ({ id: f.id, label: folderLabel(folders, f.id) }))].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <select className={`${inputCls} py-1 text-xs ${className}`} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

type Props = {
  familyId: string;
  userId: string;
  folders: SheetFolder[];
  sheets: NamedSheet[];
  counts: Record<string, number>;
  totalCount: number;
  cwd: string | null;
  setCwd: (id: string | null) => void;
  activeSheet: string;
  setActiveSheet: (id: string) => void;
  onRenameSheet: (id: string, name: string) => void;
  onDeleteSheet: (id: string, name: string) => void;
  refresh: () => void;
};

export function SheetExplorer(p: Props) {
  const [q, setQ] = useState("");
  const [moving, setMoving] = useState<string | null>(null);
  const crumbs = folderPath(p.folders, p.cwd);
  const query = q.trim().toLowerCase();
  const subFolders = query ? p.folders.filter((f) => f.name.toLowerCase().includes(query)) : p.folders.filter((f) => f.parent_id === p.cwd);
  const files = query ? p.sheets.filter((s) => s.name.toLowerCase().includes(query)) : p.sheets.filter((s) => s.folder_id === p.cwd);

  const descendants = (id: string): string[] => {
    const kids = p.folders.filter((f) => f.parent_id === id).map((f) => f.id);
    return [id, ...kids.flatMap(descendants)];
  };
  const sheetCountIn = (id: string) => {
    const ids = new Set(descendants(id));
    return p.sheets.filter((s) => s.folder_id && ids.has(s.folder_id)).length;
  };

  async function newFolder() {
    const name = window.prompt("New folder name", "")?.trim();
    if (!name) return;
    const { error } = await supabase.from("family_sheet_folders").insert({ family_id: p.familyId, parent_id: p.cwd, name: name.slice(0, 80), created_by: p.userId });
    if (error) return toast.error(error.message);
    p.refresh();
  }
  async function renameFolder(f: SheetFolder) {
    const name = window.prompt("Rename folder", f.name)?.trim();
    if (!name || name === f.name) return;
    const { error } = await supabase.from("family_sheet_folders").update({ name: name.slice(0, 80) }).eq("id", f.id);
    if (error) return toast.error(error.message);
    p.refresh();
  }
  async function deleteFolder(f: SheetFolder) {
    if (!window.confirm(`Delete folder “${f.name}” and its subfolders?\nSpreadsheets inside are kept and moved to Home.`)) return;
    const { error } = await supabase.from("family_sheet_folders").delete().eq("id", f.id);
    if (error) return toast.error(error.message);
    p.refresh();
  }
  async function moveSheet(id: string, folder: string | null) {
    const { error } = await supabase.from("family_spreadsheets").update({ folder_id: folder }).eq("id", id);
    setMoving(null);
    if (error) return toast.error(error.message);
    toast.success(`Moved to ${folderLabel(p.folders, folder)}`);
    p.refresh();
  }

  const rowCls = "flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/60";

  return (
    <section className="rounded-2xl bg-card ring-1 ring-border p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold flex items-center gap-2"><Folder className="size-4 text-primary" /> My spreadsheets</h2>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input className={`${inputCls} pl-8 w-56`} placeholder="Search folders & files…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button size="sm" variant="outline" onClick={newFolder}><FolderPlus className="size-3.5" /> New folder</Button>
        </div>
      </div>

      {!query && (
        <nav className="flex flex-wrap items-center gap-1 text-xs">
          <button className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-muted ${!p.cwd ? "font-semibold" : "text-muted-foreground"}`} onClick={() => p.setCwd(null)}><Home className="size-3" /> Home</button>
          {crumbs.map((c, i) => (
            <span key={c.id} className="inline-flex items-center gap-1">
              <ChevronRight className="size-3 text-muted-foreground" />
              <button className={`rounded px-1.5 py-0.5 hover:bg-muted ${i === crumbs.length - 1 ? "font-semibold" : "text-muted-foreground"}`} onClick={() => p.setCwd(c.id)}>{c.name}</button>
            </span>
          ))}
        </nav>
      )}

      <div className="rounded-xl ring-1 ring-border divide-y divide-border">
        {!query && !p.cwd && (
          <>
            <div className={`${rowCls} ${p.activeSheet === "" ? "bg-primary/10" : ""}`}>
              <button className="flex flex-1 items-center gap-2 text-left" onClick={() => p.setActiveSheet("")}><FileSpreadsheet className="size-4 text-muted-foreground" /> All spending</button>
              <span className="text-xs text-muted-foreground">{p.totalCount} rows</span>
            </div>
            <div className={`${rowCls} ${p.activeSheet === "none" ? "bg-primary/10" : ""}`}>
              <button className="flex flex-1 items-center gap-2 text-left" onClick={() => p.setActiveSheet("none")}><FileSpreadsheet className="size-4 text-muted-foreground" /> Added in app</button>
              <span className="text-xs text-muted-foreground">{p.counts.none ?? 0} rows</span>
            </div>
          </>
        )}
        {subFolders.map((f) => (
          <div key={f.id} className={rowCls}>
            <button className="flex flex-1 items-center gap-2 text-left" onClick={() => { setQ(""); p.setCwd(f.id); }}>
              <Folder className="size-4 text-primary fill-primary/20" />
              <span className="font-medium">{f.name}</span>
              {query && <span className="text-xs text-muted-foreground">in {folderLabel(p.folders, f.parent_id)}</span>}
            </button>
            <span className="text-xs text-muted-foreground">{sheetCountIn(f.id)} files</span>
            <button aria-label="Rename folder" className="opacity-60 hover:opacity-100" onClick={() => renameFolder(f)}><Pencil className="size-3.5" /></button>
            <button aria-label="Delete folder" className="opacity-60 hover:opacity-100" onClick={() => deleteFolder(f)}><Trash2 className="size-3.5" /></button>
          </div>
        ))}
        {files.map((s) => (
          <div key={s.id} className={`${rowCls} ${p.activeSheet === s.id ? "bg-primary/10" : ""}`}>
            <button className="flex flex-1 items-center gap-2 text-left" onClick={() => p.setActiveSheet(s.id)}>
              <FileSpreadsheet className="size-4 text-primary" />
              <span>{s.name}</span>
              {query && <span className="text-xs text-muted-foreground">in {folderLabel(p.folders, s.folder_id)}</span>}
            </button>
            <span className="text-xs text-muted-foreground">{p.counts[s.id] ?? 0} rows</span>
            {moving === s.id ? (
              <FolderSelect folders={p.folders} value={s.folder_id} onChange={(v) => moveSheet(s.id, v)} className="w-44" />
            ) : (
              <button aria-label="Move to folder" className="opacity-60 hover:opacity-100" onClick={() => setMoving(s.id)}><FolderInput className="size-3.5" /></button>
            )}
            <button aria-label="Rename" className="opacity-60 hover:opacity-100" onClick={() => p.onRenameSheet(s.id, s.name)}><Pencil className="size-3.5" /></button>
            <button aria-label="Delete" className="opacity-60 hover:opacity-100" onClick={() => p.onDeleteSheet(s.id, s.name)}><Trash2 className="size-3.5" /></button>
          </div>
        ))}
        {subFolders.length === 0 && files.length === 0 && (query || p.cwd) && (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">{query ? `Nothing matches “${q}”.` : "This folder is empty. Import a spreadsheet into it, or move one here."}</p>
        )}
      </div>
    </section>
  );
}
