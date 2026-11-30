create table public.tennis_state (owner uuid primary key references auth.users(id) on delete cascade, state jsonb not null, version integer not null default 0);
alter table public.tennis_state enable row level security;
revoke all on public.tennis_state from anon;
grant select, insert, update on public.tennis_state to authenticated;
create policy own_read on public.tennis_state for select to authenticated using (auth.uid() = owner);
create policy own_insert on public.tennis_state for insert to authenticated with check (auth.uid() = owner);
create policy own_update on public.tennis_state for update to authenticated using (auth.uid() = owner) with check (auth.uid() = owner);
