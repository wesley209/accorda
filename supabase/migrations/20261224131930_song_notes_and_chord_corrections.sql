create table if not exists public.job_notes (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now(),
  constraint job_notes_content_length check (char_length(content) <= 5000)
);

alter table public.job_notes enable row level security;

create policy "Users can read their own job notes"
  on public.job_notes for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their own job notes"
  on public.job_notes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.jobs
      where jobs.id = job_notes.job_id and jobs.user_id = (select auth.uid())
    )
  );

create policy "Users can update their own job notes"
  on public.job_notes for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.jobs
      where jobs.id = job_notes.job_id and jobs.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.jobs
      where jobs.id = job_notes.job_id and jobs.user_id = (select auth.uid())
    )
  );

create policy "Owners can correct chords on unlocked jobs"
  on public.chords for update to authenticated
  using (
    exists (
      select 1 from public.jobs
      where jobs.id = chords.job_id
        and jobs.user_id = (select auth.uid())
        and jobs.piano_unlocked
    )
  )
  with check (
    exists (
      select 1 from public.jobs
      where jobs.id = chords.job_id
        and jobs.user_id = (select auth.uid())
        and jobs.piano_unlocked
    )
  );
