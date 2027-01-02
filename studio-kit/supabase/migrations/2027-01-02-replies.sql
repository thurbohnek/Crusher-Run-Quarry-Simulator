-- Studio.grane (2.1.2027): replies to feedback, all games. Safe to run again.
-- The phone makes a random code when the player sends feedback (data.reply). Only who has the code can fetch the reply.
create table if not exists public.studio_replies (
  id bigint generated always as identity primary key,
  game text not null check (length(game) <= 40),
  code text not null check (length(code) between 32 and 60),
  text text not null check (length(btrim(text)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists studio_replies_code on public.studio_replies (code);
create index if not exists studio_events_reply on public.studio_events ((data ->> 'reply')) where kind = 'feedback';
alter table public.studio_replies enable row level security;   -- no policies: nobody can read the table through the API
revoke all on public.studio_replies from anon, authenticated;

-- unread replies to the codes on this phone
create or replace function public.studio_my_replies(p_game text, p_codes text[]) returns table (id bigint, text text, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select r.id, r.text, r.created_at from public.studio_replies r
  where r.game = p_game and r.read_at is null and r.code = any (p_codes[1:20]) and r.created_at > now() - interval '90 days'
  order by r.created_at limit 5
$$;
-- the player has read it
create or replace function public.studio_reply_read(p_game text, p_codes text[], p_id bigint) returns void
language sql volatile security definer set search_path to '' as $$
  update public.studio_replies set read_at = now() where id = p_id and game = p_game and code = any (p_codes[1:20]) and read_at is null
$$;
-- "Delete my online data": the replies AND the feedback that carries these codes
create or replace function public.studio_replies_delete(p_game text, p_codes text[]) returns void
language sql volatile security definer set search_path to '' as $$
  delete from public.studio_replies where game = p_game and code = any (p_codes[1:20]);
  delete from public.studio_events where kind = 'feedback' and game = p_game and data ->> 'reply' = any (p_codes[1:20]) and length(data ->> 'reply') >= 32;
$$;
-- Studio.grane answers:  select public.studio_reply(<id from studio_events>, 'Thank you ...');
create or replace function public.studio_reply(p_event bigint, p_text text) returns text
language plpgsql volatile security definer set search_path to '' as $$
declare g text; c text;
begin
  select game, data ->> 'reply' into g, c from public.studio_events where id = p_event and kind = 'feedback';
  if not found then return 'Fant ikke tilbakemeldingen'; end if;
  if coalesce(length(c), 0) < 32 then return 'Kan ikke svares på: sendt fra en versjon uten svarkode'; end if;
  insert into public.studio_replies (game, code, text) values (g, c, btrim(p_text));
  return 'Svaret er lagt ut';
end $$;
revoke all on function public.studio_my_replies(text, text[]), public.studio_reply_read(text, text[], bigint),
  public.studio_replies_delete(text, text[]), public.studio_reply(bigint, text) from public, anon, authenticated;
grant execute on function public.studio_my_replies(text, text[]), public.studio_reply_read(text, text[], bigint),
  public.studio_replies_delete(text, text[]) to anon, authenticated;

-- old replies go after 90 days
create or replace function public.studio_events_cleanup() returns void
language sql security definer set search_path to 'public' as $$
  delete from public.studio_events where at < now() - interval '24 months';
  delete from public.studio_replies where created_at < now() - interval '90 days';
$$;

-- the phone notice shows the number to answer with, when the message can be answered
create or replace function public.studio_feedback_notify() returns trigger
language plpgsql security definer set search_path to '' as $$
declare topic text; n int; g text; txt text; d text;
begin
  begin
    txt := btrim(coalesce(new.data->>'text', ''));
    if txt = '' then return null; end if;
    if exists (select 1 from public.studio_test_builds t where t.build = split_part(new.device, ' · ', 3)) then return null; end if;
    select count(*) into n from public.studio_events e where e.kind = 'feedback' and e.at > now() - interval '1 hour';
    if n > 20 then return null; end if;
    select value into topic from public.admin_config where admin_config.key = 'ntfy_topic';
    if topic is null then return null; end if;
    g := case new.game when 'molten' then 'Molten' when 'crusher-run' then 'Crusher' when 'dirtshot' then 'Dirtshot'
      when 'quackpocalypse' then 'Quackpocalypse' when 'glass' then 'Glass' else left(new.game, 30) end;
    d := case when new.device ilike '%iphone%' then 'iPhone' when new.device ilike '%android%' then 'Android' else 'Nett' end;
    perform net.http_post(url := 'https://ntfy.sh/', headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('topic', topic, 'title', 'Ny tilbakemelding: ' || g,
        'message', left(txt, 1500) || E'\n\n' || d || ' · versjon ' || left(coalesce(new.ver, '?'), 20)
          || case when length(coalesce(new.data->>'reply', '')) >= 32 then E'\nSvar: ' || new.id else '' end,
        'tags', jsonb_build_array('speech_balloon'), 'priority', 3));
  exception when others then null;
  end;
  return null;
end $$;
