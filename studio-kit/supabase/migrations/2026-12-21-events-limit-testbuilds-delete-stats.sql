-- Studio.grane (21.12.2026): limit on play-stat inserts, test phones out of the views, "delete my data" includes play stats.
-- NOT RUN YET when this file was added – see CHANGES / project doc GJENNOMGANG-21-DES.md for status.

-- 1) limit on anonymous inserts: rows over the limit are dropped silently (the game gets a normal answer, no retry)
create or replace function public.studio_events_limit() returns trigger
language plpgsql volatile security definer set search_path to '' as $$
declare n int;
begin
  if current_setting('request.jwt.claims', true) is null then return new; end if;  -- not through the API (SQL, maintenance)
  select count(*) into n from (select 1 from public.studio_events e
    where e.game = new.game and e.player = new.player and e.at > now() - interval '1 hour' limit 300) x;
  if n >= 300 then return null; end if;
  select count(*) into n from (select 1 from public.studio_events e
    where e.game = new.game and e.at > now() - interval '1 hour' limit 20000) x;
  if n >= 20000 then return null; end if;
  return new;
end $$;
revoke all on function public.studio_events_limit() from public, anon, authenticated;
drop trigger if exists studio_events_limit on public.studio_events;
create trigger studio_events_limit before insert on public.studio_events for each row execute function public.studio_events_limit();

-- 2) test phones (closed-test services, emulators): not counted in the views, raw rows are kept
create table if not exists public.studio_test_builds (build text primary key, note text, added_at timestamptz not null default now());
alter table public.studio_test_builds enable row level security;
revoke all on public.studio_test_builds from anon, authenticated;
insert into public.studio_test_builds(build, note) values
 ('OnePlus8Pro Build/QKR1.191246.002','95 player ids on one build, 13 languages (21.12.2026)'),
 ('CPH2683 Build/UP1A.231005.007','27 player ids on one build'),
 ('808SH Build/S2007','22 player ids on one build, data cleared between sessions'),
 ('sdk_gphone64_x86_64 Build/UE1A.230829.050','Android emulator')
on conflict (build) do nothing;

create or replace view public.studio_daily with (security_invoker=true) as
 select game, (at at time zone 'Europe/Oslo')::date as day,
    count(distinct player) as players, count(distinct session) as sessions,
    count(*) filter (where kind = 'beat') as play_minutes,
    count(*) filter (where kind = 'run') as runs,
    count(*) filter (where kind = 'upgrade') as upgrades,
    count(*) filter (where kind = 'error') as errors
   from public.studio_events e
  where not exists (select 1 from public.studio_test_builds t where t.build = split_part(e.device, ' · ', 3))
  group by game, ((at at time zone 'Europe/Oslo')::date)
  order by ((at at time zone 'Europe/Oslo')::date) desc, game;

create or replace view public.studio_player_days with (security_invoker=true) as
 select game, player, count(distinct (at at time zone 'Europe/Oslo')::date) as days,
    count(*) filter (where kind = 'beat') as play_minutes,
    min(at) as first_seen, max(at) as last_seen,
    bool_or((data ->> 'native') = '1' or device like '%app-android%' or (data ->> 'host') like 'app-%') as app,
    max(device) as device
   from public.studio_events e
  where not exists (select 1 from public.studio_test_builds t where t.build = split_part(e.device, ' · ', 3))
  group by game, player;

-- feedback from test phones is still shown, marked in the last column
create or replace view public.studio_feedback with (security_invoker=true) as
 select at, game, player, ver, device, data ->> 'text' as text, data,
    exists (select 1 from public.studio_test_builds t where t.build = split_part(e.device, ' · ', 3)) as test_phone
   from public.studio_events e where kind = 'feedback' order by at desc;

-- 3) "Delete my online data" also deletes the play stats of the random player code the game sends along
drop function if exists public.studio_delete_my_data(text);
create function public.studio_delete_my_data(p_game text, p_stats_id text default null) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then return; end if;
  delete from public.studio_saves where game = p_game and user_id = auth.uid();
  delete from public.studio_admins where game = p_game and user_id = auth.uid();
  if length(coalesce(p_stats_id, '')) >= 16 then   -- a random code only this phone knows
    delete from public.studio_events where game = p_game and player = p_stats_id;
  end if;
  -- purchases are kept (the stores keep their receipts; needed against double payouts)
end $$;
revoke all on function public.studio_delete_my_data(text, text) from public, anon;
grant execute on function public.studio_delete_my_data(text, text) to authenticated;
