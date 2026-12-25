alter table public.profiles
  add column if not exists musician_status text,
  add column if not exists instruments text[] not null default '{}',
  add column if not exists discovery_source text;

update public.profiles as profile
set
  full_name = coalesce(profile.full_name, account.raw_user_meta_data ->> 'full_name'),
  musician_status = coalesce(profile.musician_status, account.raw_user_meta_data ->> 'musician_status'),
  instruments = case
    when cardinality(profile.instruments) = 0
      and jsonb_typeof(account.raw_user_meta_data -> 'instruments') = 'array'
      then array(select jsonb_array_elements_text(account.raw_user_meta_data -> 'instruments'))
    else profile.instruments
  end,
  discovery_source = coalesce(profile.discovery_source, account.raw_user_meta_data ->> 'discovery_source')
from auth.users as account
where account.id = profile.id;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, full_name, credits, musician_status, instruments, discovery_source)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    10,
    new.raw_user_meta_data ->> 'musician_status',
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'instruments') = 'array'
        then array(select jsonb_array_elements_text(new.raw_user_meta_data -> 'instruments'))
      else '{}'::text[]
    end,
    new.raw_user_meta_data ->> 'discovery_source'
  );
  insert into public.credit_transactions (user_id, amount, reason)
  values (new.id, 10, 'bonus');
  return new;
end;
$function$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop policy if exists own_profile_update on public.profiles;
create policy own_profile_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

grant update (full_name, musician_status, instruments, discovery_source)
  on public.profiles to authenticated;
