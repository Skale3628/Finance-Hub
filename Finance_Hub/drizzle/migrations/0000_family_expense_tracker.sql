CREATE TABLE public.families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text), 1, 8)),
  currency text NOT NULL DEFAULT 'INR',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.family_members (
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member',
  display_name text NOT NULL DEFAULT 'Member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (family_id, user_id)
);
CREATE TABLE public.household_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  spent_by uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  merchant text,
  category text NOT NULL DEFAULT 'Other',
  expense_date date NOT NULL DEFAULT current_date,
  payment_method text,
  notes text,
  receipt_path text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.household_expenses (family_id, expense_date DESC);
CREATE TABLE public.family_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  category text NOT NULL,
  monthly_limit numeric(12,2) NOT NULL CHECK (monthly_limit >= 0),
  UNIQUE (family_id, category)
);
CREATE TABLE public.recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  category text NOT NULL DEFAULT 'Bills & Utilities',
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly','monthly','yearly')),
  next_due date NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.families, public.family_members, public.household_expenses, public.family_budgets, public.recurring_bills TO authenticated;
GRANT ALL ON public.families, public.family_members, public.household_expenses, public.family_budgets, public.recurring_bills TO service_role;

ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_family_member(_family uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.family_members WHERE family_id = _family AND user_id = auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.is_family_owner(_family uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.family_members WHERE family_id = _family AND user_id = auth.uid() AND role = 'owner')
$$;

CREATE POLICY "members read family" ON public.families FOR SELECT TO authenticated USING (public.is_family_member(id));
CREATE POLICY "owner updates family" ON public.families FOR UPDATE TO authenticated USING (public.is_family_owner(id));
CREATE POLICY "owner deletes family" ON public.families FOR DELETE TO authenticated USING (public.is_family_owner(id));

CREATE POLICY "members read members" ON public.family_members FOR SELECT TO authenticated USING (public.is_family_member(family_id));
CREATE POLICY "self update member" ON public.family_members FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "leave or owner removes" ON public.family_members FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_family_owner(family_id));

CREATE POLICY "members all expenses" ON public.household_expenses FOR ALL TO authenticated
  USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id) AND created_by = auth.uid());
CREATE POLICY "members all budgets" ON public.family_budgets FOR ALL TO authenticated
  USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY "members all bills" ON public.recurring_bills FOR ALL TO authenticated
  USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));

CREATE OR REPLACE FUNCTION public.create_family(_name text, _display_name text, _currency text DEFAULT 'INR')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  INSERT INTO public.families (name, created_by, currency) VALUES (_name, auth.uid(), coalesce(_currency,'INR')) RETURNING id INTO fid;
  INSERT INTO public.family_members (family_id, user_id, role, display_name) VALUES (fid, auth.uid(), 'owner', coalesce(nullif(_display_name,''),'Me'));
  RETURN fid;
END $$;

CREATE OR REPLACE FUNCTION public.join_family(_code text, _display_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT id INTO fid FROM public.families WHERE invite_code = upper(trim(_code));
  IF fid IS NULL THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
  INSERT INTO public.family_members (family_id, user_id, role, display_name)
  VALUES (fid, auth.uid(), 'member', coalesce(nullif(_display_name,''),'Member'))
  ON CONFLICT (family_id, user_id) DO NOTHING;
  RETURN fid;
END $$;

REVOKE EXECUTE ON FUNCTION public.create_family(text,text,text), public.join_family(text,text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_family(text,text,text), public.join_family(text,text), public.is_family_member(uuid), public.is_family_owner(uuid) TO authenticated;