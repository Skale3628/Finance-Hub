import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Trash2, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useInvalidateFamilyData } from "@/lib/family";
import { ExpenseForm, draftFrom } from "@/components/ExpenseForm";
import { PageHeader } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/expenses/$id")({
  head: () => ({
    meta: [
      { title: "Expense details — FamilyPurse" },
      { name: "description", content: "View and edit a family expense." },
      { property: "og:title", content: "Expense details — FamilyPurse" },
      { property: "og:description", content: "View and edit a family expense." },
    ],
  }),
  component: ExpenseDetail,
});

function ExpenseDetail() {
  const { id } = Route.useParams();
  const { userId } = useFamily();
  const nav = useNavigate();
  const invalidate = useInvalidateFamilyData();
  const { data: exp, isPending } = useQuery({
    queryKey: ["expense", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("household_expenses").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { data: receiptUrl } = useQuery({
    queryKey: ["receipt-url", exp?.receipt_path],
    enabled: !!exp?.receipt_path,
    queryFn: async () => {
      const { data } = await supabase.storage.from("receipts").createSignedUrl(exp!.receipt_path!, 3600);
      return data?.signedUrl ?? null;
    },
  });

  if (isPending) return <div className="p-12 grid place-items-center"><Loader2 className="size-5 animate-spin text-primary" /></div>;
  if (!exp) return <div className="p-12 text-center text-sm text-muted-foreground">Expense not found. <Link to="/expenses" className="text-primary">Back</Link></div>;

  async function remove() {
    if (!confirm("Delete this expense?")) return;
    const { error } = await supabase.from("household_expenses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    invalidate();
    toast.success("Deleted");
    nav({ to: "/expenses" });
  }

  return (
    <div className="px-5 pt-12 pb-6 max-w-2xl space-y-6">
      <Link to="/expenses" className="inline-flex items-center gap-1 text-xs text-muted-foreground"><ArrowLeft className="size-3.5" /> Expenses</Link>
      <PageHeader
        eyebrow="Edit expense"
        title={exp.merchant || exp.category}
        action={<button onClick={remove} aria-label="Delete" className="size-10 rounded-full bg-destructive/15 text-destructive grid place-items-center"><Trash2 className="size-4" /></button>}
      />
      {receiptUrl && (
        exp.receipt_path?.endsWith(".pdf") ? (
          <a href={receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary"><FileText className="size-4" /> View bill PDF</a>
        ) : (
          <a href={receiptUrl} target="_blank" rel="noreferrer"><img src={receiptUrl} alt="Bill" className="max-h-64 rounded-2xl ring-1 ring-border" /></a>
        )
      )}
      <ExpenseForm
        initial={draftFrom(exp, userId)}
        showScanner={false}
        submitLabel="Save changes"
        onSubmit={async (d) => {
          const { error } = await supabase.from("household_expenses").update({
            spent_by: d.spent_by,
            amount: parseFloat(d.amount),
            merchant: d.merchant || null,
            category: d.category,
            expense_date: d.expense_date,
            payment_method: d.payment_method || null,
            notes: d.notes || null,
            items: d.items,
          }).eq("id", id);
          if (error) throw error;
          invalidate();
          toast.success("Saved");
          nav({ to: "/expenses" });
        }}
      />
    </div>
  );
}
