create table public.family_obligations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  kind text not null check (kind in ('loan','emi','insurance')),
  name text not null check (char_length(name) <= 120),
  provider text check (provider is null or char_length(provider) <= 120),
  total_amount numeric(12,2) check (total_amount is null or total_amount >= 0),
  installment_amount numeric(12,2) not null check (installment_amount >= 0),
  frequency text not null default 'monthly' check (frequency in ('monthly','quarterly','half_yearly','yearly')),
  next_due date not null,
  end_date date,
  remaining_installments int check (remaining_installments is null or remaining_installments >= 0),
  notes text check (notes is null or char_length(notes) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index family_obligations_family_idx on public.family_obligations(family_id);

grant select, insert, update, delete on public.family_obligations to authenticated;
grant all on public.family_obligations to service_role;

alter table public.family_obligations enable row level security;

create policy "Members read family obligations"
  on public.family_obligations for select to authenticated
  using (public.is_family_member(family_id));

create policy "Members add obligations"
  on public.family_obligations for insert to authenticated
  with check (public.is_family_member(family_id) and created_by = auth.uid());

create policy "Members update obligations"
  on public.family_obligations for update to authenticated
  using (public.is_family_member(family_id));

create policy "Creator or owner deletes obligations"
  on public.family_obligations for delete to authenticated
  using (created_by = auth.uid() or public.is_family_owner(family_id));