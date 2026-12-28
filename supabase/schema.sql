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
