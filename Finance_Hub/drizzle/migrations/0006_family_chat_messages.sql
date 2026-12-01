CREATE TABLE public.family_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.family_messages TO authenticated;
GRANT ALL ON public.family_messages TO service_role;
ALTER TABLE public.family_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX family_messages_family_created_idx ON public.family_messages (family_id, created_at, id);
CREATE POLICY "Family members can read messages" ON public.family_messages
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));
CREATE POLICY "Family members can send their own messages" ON public.family_messages
  FOR INSERT TO authenticated
  WITH CHECK (public.is_family_member(family_id) AND sender_id = auth.uid());
ALTER PUBLICATION supabase_realtime ADD TABLE public.family_messages;