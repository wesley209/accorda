alter table public.profiles
  add column language text not null default 'fr' check (language in ('fr', 'en')),
  add column theme text not null default 'light' check (theme in ('light', 'dark'));

grant update (language, theme) on public.profiles to authenticated;
