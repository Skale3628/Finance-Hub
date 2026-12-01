CREATE TABLE public.family_income (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  received_by uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  source text NOT NULL CHECK (char_length(source) BETWEEN 1 AND 120),
  income_date date NOT NULL DEFAULT current_date,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.family_income TO authenticated;
GRANT ALL ON public.family_income TO service_role;

ALTER TABLE public.family_income ENABLE ROW LEVEL SECURITY;

CREATE INDEX family_income_family_date_idx ON public.family_income (family_id, income_date DESC);

CREATE POLICY "Members read family income" ON public.family_income
  FOR SELECT TO authenticated USING (public.is_family_member(family_id));

CREATE POLICY "Members add family income" ON public.family_income
  FOR INSERT TO authenticated WITH CHECK (public.is_family_member(family_id) AND created_by = auth.uid());

CREATE POLICY "Creator or owner deletes family income" ON public.family_income
  FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_family_owner(family_id));