create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
      and _user_id = (select auth.uid())
  )
$$;

drop trigger if exists student_dossiers_touch on public.student_dossiers;
create trigger student_dossiers_touch
  before insert or update on public.student_dossiers
  for each row execute function public.touch_updated_at();

drop policy if exists "Signed-in accounts read content" on public.content_items;
create policy "Signed-in accounts read visible content" on public.content_items
  for select to authenticated
  using (removed = false or (select public.has_role((select auth.uid()), 'admin')));