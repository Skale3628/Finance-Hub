import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useInvalidateFamilyData } from "@/lib/family";
import { ExpenseForm, draftFrom } from "@/components/ExpenseForm";
import { PageHeader } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/expenses/new")({
  validateSearch: z.object({ mode: z.enum(["scan", "manual"]).optional() }),
  head: () => ({
    meta: [
      { title: "Add expense — FamilyPurse" },
      { name: "description", content: "Scan a bill or type in a new family expense." },
      { property: "og:title", content: "Add expense — FamilyPurse" },
      { property: "og:description", content: "Scan a bill or type in a new family expense." },
    ],
  }),
  component: NewExpense,
});

function NewExpense() {
  const { mode } = Route.useSearch();
  const { family, userId } = useFamily();
  const nav = useNavigate();
  const invalidate = useInvalidateFamilyData();

  return (
    <div className="px-5 pt-12 pb-6 max-w-2xl space-y-6">
      <PageHeader eyebrow="New expense" title={mode === "manual" ? "Enter an expense" : "Scan or add a bill"} />
      <ExpenseForm
        key={mode}
        initial={draftFrom(null, userId)}
        showScanner={mode !== "manual"}
        submitLabel="Save expense"
        onSubmit={async (d) => {
          const { error } = await supabase.from("household_expenses").insert({
            family_id: family!.id,
            created_by: userId!,
            spent_by: d.spent_by || userId!,
            amount: parseFloat(d.amount),
            merchant: d.merchant || null,
            category: d.category,
            expense_date: d.expense_date,
            payment_method: d.payment_method || null,
            notes: d.notes || null,
            items: d.items,
            receipt_path: d.receipt_path,
          });
          if (error) throw error;
          invalidate();
          toast.success("Expense saved");
          nav({ to: "/expenses" });
        }}
      />
    </div>
  );
}
