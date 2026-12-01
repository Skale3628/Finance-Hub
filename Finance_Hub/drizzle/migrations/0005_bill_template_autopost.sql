alter table public.recurring_bills
  add column if not exists auto_post boolean not null default false,
  add column if not exists spent_by uuid references auth.users(id);

create or replace function public.post_due_bill_templates(_family_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  posted int := 0;
  due date;
begin
  if not public.is_family_member(_family_id) then
    raise exception 'not a family member';
  end if;
  for b in
    select * from public.recurring_bills
    where family_id = _family_id and active and auto_post and next_due <= current_date
  loop
    due := b.next_due;
    while due <= current_date loop
      insert into public.household_expenses
        (family_id, created_by, spent_by, amount, merchant, category, expense_date, notes)
      values
        (b.family_id, auth.uid(), coalesce(b.spent_by, auth.uid()), b.amount, b.name, b.category, due, 'Auto-saved from bill template');
      posted := posted + 1;
      due := case b.frequency
        when 'weekly' then due + interval '7 days'
        when 'yearly' then due + interval '1 year'
        else due + interval '1 month'
      end::date;
    end loop;
    update public.recurring_bills set next_due = due where id = b.id;
  end loop;
  return posted;
end;
$$;

grant execute on function public.post_due_bill_templates(uuid) to authenticated;