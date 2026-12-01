CREATE TABLE public.family_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  from_user uuid NOT NULL,
  to_user uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  note text,
  settled_on date NOT NULL DEFAULT current_date,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_user <> to_user)
);
GRANT SELECT, INSERT, DELETE ON public.family_settlements TO authenticated;
GRANT ALL ON public.family_settlements TO service_role;
ALTER TABLE public.family_settlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read settlements" ON public.family_settlements FOR SELECT TO authenticated USING (public.is_family_member(family_id));
CREATE POLICY "Members record settlements" ON public.family_settlements FOR INSERT TO authenticated WITH CHECK (public.is_family_member(family_id) AND created_by = auth.uid());
CREATE POLICY "Creator or owner deletes settlements" ON public.family_settlements FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_family_owner(family_id));