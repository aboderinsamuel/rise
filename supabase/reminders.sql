-- Every five minutes, if somebody is due a nudge, ask the site to send it. Run after schema.sql.
-- Change the address if the site moves.
create extension if not exists pg_cron;
create extension if not exists pg_net;
insert into private.setting values ('notify_url', 'https://rise-lovat.vercel.app/api/notify') on conflict (name) do update set value = excluded.value;
create or replace function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  delete from private.ticket where at < now() - interval '1 hour';
  delete from private.ai_use where day < current_date - 7;
  if not exists (select 1 from private.due()) then return; end if;
  insert into private.ticket default values returning id into t;
  perform net.http_post(url := (select value from private.setting where name = 'notify_url'), body := jsonb_build_object('ticket', t), timeout_milliseconds := 20000);
end $$;
revoke all on function private.tick() from public, anon, authenticated;
select cron.schedule('rise-reminders', '*/5 * * * *', 'select private.tick()');
