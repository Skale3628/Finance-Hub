import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Database } from "@/integrations/supabase/types";

export type Family = Database["public"]["Tables"]["families"]["Row"];
export type Member = Database["public"]["Tables"]["family_members"]["Row"];
export type HouseholdExpense = Database["public"]["Tables"]["household_expenses"]["Row"];
export type FamilyIncome = Database["public"]["Tables"]["family_income"]["Row"];
export type Budget = Database["public"]["Tables"]["family_budgets"]["Row"];
export type RecurringBill = Database["public"]["Tables"]["recurring_bills"]["Row"];

export const CATEGORIES = [
  "Groceries",
  "Dining Out",
  "Bills & Utilities",
  "Rent & Housing",
  "Transport & Fuel",
  "Health & Medical",
  "Education",
  "Shopping",
  "Entertainment",
  "Travel",
  "Personal Care",
  "Gifts & Donations",
  "EMI & Loans",
  "Other",
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  Groceries: "var(--chart-1)",
  "Dining Out": "var(--chart-2)",
  "Bills & Utilities": "var(--chart-3)",
  "Rent & Housing": "var(--chart-4)",
  "Transport & Fuel": "var(--chart-5)",
};
const FALLBACK_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
export function categoryColor(c: string, i = 0) {
  return CATEGORY_COLORS[c] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length];
}

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Net banking", "Wallet", "Other"] as const;

export function money(n: number | string | null | undefined, currency = "INR") {
  const v = typeof n === "string" ? parseFloat(n) : (n ?? 0);
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(v || 0);
}

export function monthRange(d = new Date()) {
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const iso = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return { start: iso(start), end: iso(end) };
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Current user's family (first membership), plus all members. */
export function useFamily() {
  const { user, ready } = useAuth();
  const q = useQuery({
    queryKey: ["family", user?.id],
    enabled: ready && !!user,
    queryFn: async () => {
      const { data: mine, error } = await supabase
        .from("family_members")
        .select("family_id, families(*)")
        .eq("user_id", user!.id)
        .order("joined_at")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!mine?.families) return { family: null as Family | null, members: [] as Member[] };
      const { data: members, error: mErr } = await supabase
        .from("family_members")
        .select("*")
        .eq("family_id", mine.family_id)
        .order("joined_at");
      if (mErr) throw mErr;
      return { family: mine.families as Family, members: members ?? [] };
    },
  });
  const members = q.data?.members ?? [];
  const nameOf = (uid: string | null | undefined) =>
    members.find((m) => m.user_id === uid)?.display_name ?? "Someone";
  return {
    family: q.data?.family ?? null,
    members,
    nameOf,
    currency: q.data?.family?.currency ?? "INR",
    isOwner: members.some((m) => m.user_id === user?.id && m.role === "owner"),
    loading: q.isPending,
    userId: user?.id,
  };
}

export function useExpenses(familyId: string | undefined, range?: { start: string; end: string }) {
  return useQuery({
    queryKey: ["expenses", familyId, range?.start, range?.end],
    enabled: !!familyId,
    queryFn: async () => {
      let q = supabase
        .from("household_expenses")
        .select("*")
        .eq("family_id", familyId!)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (range) q = q.gte("expense_date", range.start).lte("expense_date", range.end);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useIncomes(familyId: string | undefined) {
  return useQuery({
    queryKey: ["income", familyId],
    enabled: !!familyId,
    queryFn: async () => {
      if (!familyId) return [];
      const { data, error } = await supabase
        .from("family_income")
        .select("*")
        .eq("family_id", familyId)
        .order("income_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useBudgets(familyId: string | undefined) {
  return useQuery({
    queryKey: ["budgets", familyId],
    enabled: !!familyId,
    queryFn: async () => {
      const { data, error } = await supabase.from("family_budgets").select("*").eq("family_id", familyId!).order("category");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useBills(familyId: string | undefined) {
  return useQuery({
    queryKey: ["bills", familyId],
    enabled: !!familyId,
    queryFn: async () => {
      const { data, error } = await supabase.from("recurring_bills").select("*").eq("family_id", familyId!).order("next_due");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export type Obligation = Database["public"]["Tables"]["family_obligations"]["Row"];

export function useObligations(familyId: string | undefined) {
  return useQuery({
    queryKey: ["obligations", familyId],
    enabled: !!familyId,
    queryFn: async () => {
      const { data, error } = await supabase.from("family_obligations").select("*").eq("family_id", familyId!).order("next_due");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useInvalidateFamilyData() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["expenses"] });
    qc.invalidateQueries({ queryKey: ["budgets"] });
    qc.invalidateQueries({ queryKey: ["bills"] });
    qc.invalidateQueries({ queryKey: ["obligations"] });
    qc.invalidateQueries({ queryKey: ["income"] });
    qc.invalidateQueries({ queryKey: ["family"] });
  };
}

export function advanceDue(date: string, frequency: string) {
  const d = new Date(date + "T00:00:00");
  if (frequency === "weekly") d.setDate(d.getDate() + 7);
  else if (frequency === "yearly") d.setFullYear(d.getFullYear() + 1);
  else if (frequency === "quarterly") d.setMonth(d.getMonth() + 3);
  else if (frequency === "half_yearly") d.setMonth(d.getMonth() + 6);
  else d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysUntil(date: string) {
  const t = new Date(todayIso() + "T00:00:00").getTime();
  return Math.round((new Date(date + "T00:00:00").getTime() - t) / 86400000);
}
