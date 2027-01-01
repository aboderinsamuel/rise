-- Rise: one row per saved day, plus one for the person's profile.
-- Safe to run again.
create table if not exists public.entries (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (id ~ '^(profile|d-[0-9]{4}-[0-9]{2}-[0-9]{2})$'),
  data       jsonb       not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000),
  updated_at bigint      not null,              -- when the person made the change, from their device
  server_at  timestamptz not null default now(), -- when it arrived here
  primary key (user_id, id)
);
create index if not exists entries_arrived on public.entries (user_id, server_at, id);

-- Everyone can reach their own rows and nobody else's.
alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;
grant select, insert, update, delete on public.entries to authenticated;

drop policy if exists "read own"   on public.entries;
drop policy if exists "add own"    on public.entries;
drop policy if exists "change own" on public.entries;
drop policy if exists "remove own" on public.entries;
create policy "read own"   on public.entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own"    on public.entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own" on public.entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "remove own" on public.entries for delete to authenticated using ((select auth.uid()) = user_id);

-- Saves many rows at once. An older change never replaces a newer one.
create or replace function public.save_entries(items jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.entries as e (user_id, id, data, updated_at)
  select (select auth.uid()), i ->> 'id', i -> 'data', (i ->> 'updated_at')::bigint
  from jsonb_array_elements(items) i
  on conflict (user_id, id) do update
    set data = excluded.data, updated_at = excluded.updated_at, server_at = now()
    where excluded.updated_at > e.updated_at;
$$;

-- Lets a person delete their own account. Their rows go with it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.save_entries(jsonb)   from public, anon;
revoke all on function public.delete_my_account()   from public, anon;
grant execute on function public.save_entries(jsonb) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

/* ---------- Behind the scenes: only the functions below can reach these ---------- */
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.ai_use (user_id uuid references auth.users (id) on delete cascade, day date, n int not null, primary key (user_id, day));
create table if not exists private.push (endpoint text primary key, user_id uuid not null references auth.users (id) on delete cascade, sub jsonb not null, tz text not null, morning time, evening time, morning_on date, evening_on date);
create index if not exists push_user on private.push (user_id);
create table if not exists private.widget (user_id uuid primary key references auth.users (id) on delete cascade, token uuid not null unique default gen_random_uuid());
create table if not exists private.ticket (id uuid primary key default gen_random_uuid(), at timestamptz not null default now(), used boolean not null default false);
create table if not exists private.setting (name text primary key, value text not null);
alter table private.ai_use enable row level security; alter table private.push enable row level security; alter table private.widget enable row level security;
alter table private.ticket enable row level security; alter table private.setting enable row level security;

-- Counts one question to the AI. False once the person, or everyone together, has had enough for a day.
create or replace function public.use_ai() returns boolean language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into private.ai_use as a (user_id, day, n) values (auth.uid(), current_date, 1)
    on conflict (user_id, day) do update set n = a.n + 1 returning a.n into c;
  return c <= 40 and (select sum(n) from private.ai_use where day = current_date) <= 5000;
end $$;

-- Reminders for this phone. New times apply to all of the person's phones.
create or replace function public.save_push(p_sub jsonb, p_tz text, p_morning text, p_evening text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); e text := p_sub ->> 'endpoint';
begin
  if u is null then raise exception 'not signed in'; end if;
  if e is null or length(p_sub::text) > 2000 or e !~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' then raise exception 'unknown push service'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then raise exception 'unknown time zone'; end if;
  insert into private.push as p (endpoint, user_id, sub, tz, morning, evening) values (e, u, p_sub, p_tz, p_morning::time, p_evening::time)
    on conflict (endpoint) do update set user_id = u, sub = excluded.sub, tz = excluded.tz;
  update private.push set morning = p_morning::time, evening = p_evening::time where user_id = u;
  delete from private.push where user_id = u and endpoint <> e and endpoint not in (select endpoint from private.push where user_id = u order by endpoint limit 9);
end $$;
create or replace function public.drop_push(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from private.push where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Who should be nudged right now. Skips mornings already prayed and days already closed.
create or replace function private.due() returns table (endpoint text, sub jsonb, kind text, remaining int, local_day date) language sql stable set search_path = '' as $$
  select p.endpoint, p.sub, k.kind,
    case when e.id is null then null else (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(e.data -> 'tasks') = 'array' then e.data -> 'tasks' else '[]'::jsonb end) t where coalesce(t ->> 'progress', '0') <> '1') end,
    x.l::date
  from private.push p
  cross join lateral (select now() at time zone p.tz as l) x
  cross join lateral (values ('morning', p.morning, p.morning_on), ('evening', p.evening, p.evening_on)) k (kind, at, done)
  left join public.entries f on f.user_id = p.user_id and f.id = 'profile'
  left join public.entries e on e.user_id = p.user_id
    and e.id = 'd-' || to_char(x.l - make_interval(hours => case when f.data ->> 'turn' ~ '^[0-9]$' then (f.data ->> 'turn')::int else 3 end), 'YYYY-MM-DD')
  where k.at is not null and x.l::time >= k.at and x.l::time - k.at < interval '30 minutes' and (k.done is null or k.done < x.l::date)
    and coalesce(e.data ->> case k.kind when 'morning' then 'prayed' else 'closed' end, 'false') <> 'true';
$$;
-- The sender shows a one-time ticket that only the database can write, so no password is shared between them.
create or replace function public.due_pushes(p_ticket uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  update private.ticket set used = true where id = p_ticket and not used and at > now() - interval '10 minutes';
  if not found then return '[]'::jsonb; end if;
  with d as materialized (select * from private.due()),
  m as (update private.push p set morning_on = case when x.m then x.day else p.morning_on end, evening_on = case when x.e then x.day else p.evening_on end
    from (select d.endpoint, bool_or(kind = 'morning') m, bool_or(kind = 'evening') e, max(local_day) as day from d group by d.endpoint) x where x.endpoint = p.endpoint)
  select coalesce(jsonb_agg(jsonb_build_object('sub', d.sub, 'kind', d.kind, 'left', d.remaining)), '[]'::jsonb) into r from d;
  return r;
end $$;
create or replace function public.gone_pushes(p_ticket uuid, p_endpoints text[]) returns void language sql security definer set search_path = '' as $$
  delete from private.push where endpoint = any (p_endpoints) and exists (select 1 from private.ticket where id = p_ticket and used and at > now() - interval '10 minutes');
$$;

-- A private link for the home screen widget. A new one stops the old one.
create or replace function public.my_widget(p_new boolean default false) returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into private.widget as w (user_id) values (auth.uid()) on conflict (user_id) do update set token = case when p_new then gen_random_uuid() else w.token end returning w.token into t;
  return t;
end $$;
-- What the widget needs, and nothing private like notes or prayers.
create or replace function public.widget_rows(p_token uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select jsonb_build_object('start', data -> 'start', 'turn', data -> 'turn', 'habits', data -> 'habits') from public.entries e where e.user_id = w.user_id and id = 'profile'),
    'days', (select coalesce(jsonb_object_agg(substr(id, 3), jsonb_build_object('prayed', data -> 'prayed', 'closed', data -> 'closed', 'skip', data -> 'skip', 'tasks', data -> 'tasks')), '{}'::jsonb) from public.entries e where e.user_id = w.user_id and id <> 'profile'))
  from private.widget w where w.token = p_token;
$$;

revoke all on function public.use_ai(), public.save_push(jsonb, text, text, text), public.drop_push(text), public.my_widget(boolean), public.due_pushes(uuid), public.gone_pushes(uuid, text[]), public.widget_rows(uuid), private.due() from public, anon, authenticated;
grant execute on function public.use_ai(), public.save_push(jsonb, text, text, text), public.drop_push(text), public.my_widget(boolean) to authenticated;
grant execute on function public.due_pushes(uuid), public.gone_pushes(uuid, text[]), public.widget_rows(uuid) to anon;
