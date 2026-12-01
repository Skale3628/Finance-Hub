import { useState } from "react";
import { toast } from "sonner";
import { Home, KeyRound, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const inputCls =
  "w-full rounded-xl bg-background/60 ring-1 ring-border px-3.5 py-3 text-sm outline-none focus:ring-primary";

export function FamilySetup() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const defaultName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email?.split("@")[0] ?? "";
  const [displayName, setDisplayName] = useState(defaultName);
  const [familyName, setFamilyName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    const { error } = await supabase.rpc("create_family", { _name: familyName, _display_name: displayName, _currency: currency });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Family created!");
    qc.invalidateQueries({ queryKey: ["family"] });
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy("join");
    const { error } = await supabase.rpc("join_family", { _code: code, _display_name: displayName });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("You joined the family!");
    qc.invalidateQueries({ queryKey: ["family"] });
  }

  return (
    <div className="min-h-app px-5 py-12 flex items-center justify-center">
      <div className="w-full max-w-3xl">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-[0.18em]">Welcome to FamilyPurse</p>
        <h1 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight">Set up your family</h1>
        <p className="mt-2 text-sm text-muted-foreground">Start a new family group, or join one using an invite code from a family member.</p>

        <div className="mt-6">
          <label className="text-xs font-medium text-muted-foreground">Your name in the family</label>
          <input className={`${inputCls} mt-1.5 max-w-sm`} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Mom, Rahul" />
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <form onSubmit={create} className="rounded-3xl bg-card/80 backdrop-blur ring-1 ring-border p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold"><Home className="size-4 text-primary" /> Create a family</div>
            <input required className={inputCls} value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="The Sharma Family" />
            <select className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {["INR", "USD", "EUR", "GBP", "AED", "CAD", "AUD", "SGD"].map((c) => <option key={c}>{c}</option>)}
            </select>
            <button disabled={!!busy} className="w-full rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold disabled:opacity-60">
              {busy === "create" ? <Loader2 className="size-4 animate-spin mx-auto" /> : "Create family"}
            </button>
          </form>
          <form onSubmit={join} className="rounded-3xl bg-card/80 backdrop-blur ring-1 ring-border p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold"><KeyRound className="size-4 text-primary" /> Join with a code</div>
            <input required className={`${inputCls} uppercase tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="AB12CD34" maxLength={8} />
            <p className="text-xs text-muted-foreground">Ask the family creator for the code on their Family page.</p>
            <button disabled={!!busy} className="w-full rounded-xl bg-secondary text-secondary-foreground ring-1 ring-border py-3 text-sm font-semibold disabled:opacity-60">
              {busy === "join" ? <Loader2 className="size-4 animate-spin mx-auto" /> : "Join family"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
