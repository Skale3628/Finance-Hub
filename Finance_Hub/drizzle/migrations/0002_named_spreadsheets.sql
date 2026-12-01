CREATE TABLE public.family_spreadsheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  source_file text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.family_spreadsheets TO authenticated;
GRANT ALL ON public.family_spreadsheets TO service_role;
ALTER TABLE public.family_spreadsheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read sheets" ON public.family_spreadsheets FOR SELECT TO authenticated USING (public.is_family_member(family_id));
CREATE POLICY "members create sheets" ON public.family_spreadsheets FOR INSERT TO authenticated WITH CHECK (public.is_family_member(family_id) AND created_by = auth.uid());
CREATE POLICY "creator or owner renames" ON public.family_spreadsheets FOR UPDATE TO authenticated USING (created_by = auth.uid() OR public.is_family_owner(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY "creator or owner deletes" ON public.family_spreadsheets FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_family_owner(family_id));
ALTER TABLE public.household_expenses ADD COLUMN sheet_id uuid REFERENCES public.family_spreadsheets(id) ON DELETE SET NULL;
CREATE INDEX household_expenses_sheet_idx ON public.household_expenses(sheet_id);