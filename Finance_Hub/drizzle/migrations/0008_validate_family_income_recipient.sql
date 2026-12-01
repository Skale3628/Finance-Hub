DROP POLICY "Members add family income" ON public.family_income;

CREATE POLICY "Members add family income" ON public.family_income
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_family_member(family_id)
    AND created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.family_members member
      WHERE member.family_id = family_income.family_id
        AND member.user_id = family_income.received_by
    )
  );