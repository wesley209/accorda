create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, full_name, credits)
  values (new.id, new.raw_user_meta_data ->> 'full_name', 10);
  insert into public.credit_transactions (user_id, amount, reason)
  values (new.id, 10, 'bonus');
  return new;
end;
$function$;
