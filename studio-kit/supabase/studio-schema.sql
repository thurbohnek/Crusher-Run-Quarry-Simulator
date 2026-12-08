-- Studio kit: shared server tables for every Studio.grane game (Supabase).
-- Made from Stable's tables, but every row has a `game` column, so all new games can share ONE Supabase project
-- without touching Stable's own tables (players, saves, game_flags …).
-- Installed in aagsijugicoyvrjpbwfk 29.11.2026 (run by Ørjan in the SQL Editor; grants tightened after). Game 'molten' registered.
-- DECIDED (Ørjan 29.11.2026): every new game uses this shared project – Stable's, aagsijugicoyvrjpbwfk.
-- Run the whole file once in the SQL Editor (it is safe to run again). Then add the game:
--   insert into public.studio_games(game, name) values ('molten', 'Molten Mill Idle');
--
-- Tables
--   studio_games      the games (and their store settings for studio-iap-grant)
--   studio_saves      cloud save per (game, player) + 12-character restore code; prev_data keeps the save before
--   studio_flags      switches per game (on_at <= now() = on)
--   studio_admins     players who see every switch on (testing purchases/ads)
--   studio_purchases  store transactions given out once (written only by the edge function studio-iap-grant)
-- Functions (called by runtime/10-cloud.js and 20-flags.js, always with p_game)
--   studio_my_flags(p_game)            switches that are on for me
--   studio_restore(p_game, p_code)     the save behind a restore code (moves progress to a new phone)
--   studio_delete_my_data(p_game)      GDPR: removes my rows for this game

create table if not exists public.studio_games(
  game text primary key check (game ~ '^[a-z][a-z0-9-]{1,30}$'),
  name text not null,
  play_package text,                         -- Google Play package (for consuming coin packs)
  products text[] not null default '{}',     -- every store product id
  consumables text[] not null default '{}',  -- the ones that can be bought again
  created_at timestamptz not null default now()
);
alter table public.studio_games enable row level security;
drop policy if exists "Anyone reads games" on public.studio_games;
create policy "Anyone reads games" on public.studio_games for select to anon, authenticated using (true);
revoke all on public.studio_games from anon, authenticated;   -- Supabase gives new tables every privilege by default
grant select on public.studio_games to anon, authenticated;

create table if not exists public.studio_saves(
  game text not null references public.studio_games(game) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}',
  prev_data jsonb,
  restore_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 12)),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (game, user_id)
);
alter table public.studio_saves enable row level security;
drop policy if exists "Own save" on public.studio_saves;
create policy "Own save" on public.studio_saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.studio_saves from anon, authenticated;
grant select, insert, update on public.studio_saves to authenticated;

-- keep the previous save (undo for "my progress is gone"); a restore code can never be changed by the player
create or replace function public.studio_saves_keep_prev() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.data is distinct from old.data then new.prev_data := old.data; end if;
  new.restore_code := old.restore_code;
  new.created_at := old.created_at;
  return new;
end $$;
drop trigger if exists studio_saves_keep_prev on public.studio_saves;
create trigger studio_saves_keep_prev before update on public.studio_saves for each row execute function public.studio_saves_keep_prev();
revoke all on function public.studio_saves_keep_prev() from public, anon, authenticated;

create table if not exists public.studio_flags(
  game text not null references public.studio_games(game) on delete cascade,
  key text not null,
  on_at timestamptz,
  note text,
  primary key (game, key)
);
alter table public.studio_flags enable row level security;
revoke all on public.studio_flags from anon, authenticated;

create table if not exists public.studio_admins(
  game text not null references public.studio_games(game) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  note text,
  primary key (game, user_id)
);
alter table public.studio_admins enable row level security;
revoke all on public.studio_admins from anon, authenticated;

create table if not exists public.studio_purchases(
  tx_id text primary key,
  game text not null references public.studio_games(game) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  product text not null,
  store text not null,
  sandbox boolean not null default false,
  bought_at timestamptz,
  granted_at timestamptz not null default now()
);
create index if not exists studio_purchases_user on public.studio_purchases(game, user_id);
alter table public.studio_purchases enable row level security;
drop policy if exists "Own purchases" on public.studio_purchases;
create policy "Own purchases" on public.studio_purchases for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.studio_purchases from anon, authenticated;
grant select on public.studio_purchases to authenticated;

-- every new game gets the kit's switches, all off
create or replace function public.studio_games_flags() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  insert into public.studio_flags(game, key, note) values
    (new.game, 'store_ios', 'App Store purchases'), (new.game, 'store_android', 'Google Play purchases'),
    (new.game, 'ads_ios', 'AdMob in the iPhone app'), (new.game, 'ads_android', 'AdMob in the Android app')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists studio_games_flags on public.studio_games;
create trigger studio_games_flags after insert on public.studio_games for each row execute function public.studio_games_flags();
revoke all on function public.studio_games_flags() from public, anon, authenticated;

create or replace function public.studio_my_flags(p_game text) returns text[]
language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(f.key order by f.key), '{}') from public.studio_flags f
  where f.game = p_game and (f.on_at <= now()
    or exists (select 1 from public.studio_admins a where a.game = p_game and a.user_id = auth.uid()))
$$;
revoke all on function public.studio_my_flags(text) from public, anon;
grant execute on function public.studio_my_flags(text) to authenticated;

-- a wrong code is answered with null; at most 20 tries per player per hour (stops guessing)
create table if not exists public.studio_restore_tries(user_id uuid not null, at timestamptz not null default now());
create index if not exists studio_restore_tries_u on public.studio_restore_tries(user_id, at);
alter table public.studio_restore_tries enable row level security;
revoke all on public.studio_restore_tries from anon, authenticated;
create or replace function public.studio_restore(p_game text, p_code text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare d jsonb;
begin
  if auth.uid() is null then return null; end if;
  if (select count(*) from public.studio_restore_tries where user_id = auth.uid() and at > now() - interval '1 hour') >= 20 then
    raise exception 'too many tries';
  end if;
  insert into public.studio_restore_tries(user_id) values (auth.uid());
  delete from public.studio_restore_tries where at < now() - interval '1 day';
  select s.data into d from public.studio_saves s
   where s.game = p_game and s.restore_code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Fa-f]', '', 'g'));
  return d;
end $$;
revoke all on function public.studio_restore(text, text) from public, anon;
grant execute on function public.studio_restore(text, text) to authenticated;

create or replace function public.studio_delete_my_data(p_game text) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then return; end if;
  delete from public.studio_saves where game = p_game and user_id = auth.uid();
  delete from public.studio_admins where game = p_game and user_id = auth.uid();
  -- purchases are kept (the stores keep their receipts; needed against double payouts)
end $$;
revoke all on function public.studio_delete_my_data(text) from public, anon;
grant execute on function public.studio_delete_my_data(text) to authenticated;

-- Stable's nightly GDPR cleanup (cron stable-gdpr-cleanup, 03.17 UTC) deletes anonymous players after 24 months
-- without activity. It used to look only at Stable's tables, so it would also have deleted active players of the new
-- games (a token refresh does not update last_sign_in_at). Now the newest studio_saves.updated_at counts too.
-- Stable's own rule is unchanged. studio_* rows go with the user (on delete cascade).
create or replace function public.gdpr_cleanup() returns void
language plpgsql security definer set search_path to '' as $function$
begin
  delete from public.reports where created_at < now() - interval '12 months';
  delete from auth.users u
   where u.is_anonymous
     and greatest(u.created_at, coalesce(u.last_sign_in_at, u.created_at),
                  coalesce((select s.updated_at from public.saves s where s.user_id = u.id), u.created_at),
                  coalesce((select c.updated_at from public.scores c where c.user_id = u.id), u.created_at),
                  coalesce((select w.updated_at from public.weekly w where w.user_id = u.id), u.created_at),
                  coalesce((select max(x.updated_at) from public.studio_saves x where x.user_id = u.id), u.created_at))
         < now() - interval '24 months';
end $function$;

-- Handy (SQL Editor):
--   switch on for everyone:   update public.studio_flags set on_at = now() where game = 'molten' and key = 'ads_android';
--   make a tester admin:      insert into public.studio_admins(game, user_id, note) select 'molten', user_id, 'Ørjan'
--                             from public.studio_saves where game = 'molten' and restore_code = '<code>';
--   find a save:              select user_id, updated_at, restore_code from public.studio_saves where game = 'molten' order by updated_at desc;


-- (kit 1.4.1, 8.12.2026) "How you compare": percent of sharing players below a value – one number, null under 20 players.
create or replace function public.studio_percentile(p_game text, p_metric text, p_value numeric)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare n int; below int;
begin
  if p_game !~ '^[a-z0-9-]{2,32}$' or p_metric !~ '^[a-zA-Z0-9_]{1,24}$' or p_value is null then return null; end if;
  with per as (
    select e.player, max((e.data->>p_metric)::numeric) v from public.studio_events e
     where e.game = p_game and e.at > now() - interval '90 days' and e.kind in ('start','beat','hide','run','progress')
       and jsonb_typeof(e.data->p_metric) = 'number' group by e.player)
  select count(*), count(*) filter (where v < p_value) into n, below from per;
  if n < 20 then return null; end if;
  return round(100.0 * below / n);
end $$;
revoke all on function public.studio_percentile(text, text, numeric) from public;
grant execute on function public.studio_percentile(text, text, numeric) to anon, authenticated;
create index if not exists studio_events_game_at on public.studio_events (game, at);
