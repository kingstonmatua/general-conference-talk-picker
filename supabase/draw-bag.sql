-- Draw bag (V2) — which talks each signed-in user has drawn.
--
-- A talk is "in the bag" unless it has a row here. Storing what was drawn
-- (not what's left) means new conference talks are automatically in
-- everyone's bag. Drawn is separate from studied: nothing here touches
-- talk_status or study_events.
--
-- Rows are removed by "Put back" (one talk, by speaker, by conference, or
-- all). Deleting the account deletes the rows via ON DELETE CASCADE, so
-- delete_own_account() needs no change.
--
-- Paste into the Supabase SQL Editor. Safe to re-run.

create table if not exists public.drawn_talks (
  user_id uuid not null references auth.users (id) on delete cascade,
  talk_id text not null,
  drawn_at timestamptz not null default now(),
  primary key (user_id, talk_id)
);

alter table public.drawn_talks enable row level security;

drop policy if exists "drawn_talks: owner select" on public.drawn_talks;
create policy "drawn_talks: owner select" on public.drawn_talks
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "drawn_talks: owner insert" on public.drawn_talks;
create policy "drawn_talks: owner insert" on public.drawn_talks
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "drawn_talks: owner delete" on public.drawn_talks;
create policy "drawn_talks: owner delete" on public.drawn_talks
  for delete to authenticated using (auth.uid() = user_id);
