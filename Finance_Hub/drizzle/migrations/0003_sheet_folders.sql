CREATE TABLE public.family_sheet_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.family_sheet_folders(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.family_sheet_folders TO authenticated;
GRANT ALL ON public.family_sheet_folders TO service_role;
ALTER TABLE public.family_sheet_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read folders" ON public.family_sheet_folders FOR SELECT TO authenticated USING (public.is_family_member(family_id));
CREATE POLICY "members create folders" ON public.family_sheet_folders FOR INSERT TO authenticated WITH CHECK (public.is_family_member(family_id) AND created_by = auth.uid());
CREATE POLICY "members update folders" ON public.family_sheet_folders FOR UPDATE TO authenticated USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY "creator or owner deletes folders" ON public.family_sheet_folders FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_family_owner(family_id));
ALTER TABLE public.family_spreadsheets ADD COLUMN folder_id uuid REFERENCES public.family_sheet_folders(id) ON DELETE SET NULL;
DROP POLICY "creator or owner renames" ON public.family_spreadsheets;
CREATE POLICY "members update sheets" ON public.family_spreadsheets FOR UPDATE TO authenticated USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));