do $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'no admin exists: keep the first-admin grant until the owner account is admin';
  end if;
end $$;

drop trigger if exists on_auth_user_confirmed on auth.users;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop function if exists public.handle_user_confirmed();
drop function if exists public.assign_first_admin(uuid);