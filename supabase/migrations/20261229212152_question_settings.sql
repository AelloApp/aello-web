alter table questions add column was_correct boolean, add column retired boolean not null default false;
create table settings(
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  instructions text not null default '' check (length(instructions) <= 1000),
  repeat_wrong boolean not null default false);
alter table settings enable row level security;
create policy own on settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on settings to authenticated;
grant all on settings to service_role;
create function drop_stale_questions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.instructions = '' then return new; end if;
  if tg_op = 'UPDATE' and new.instructions = old.instructions then return new; end if;
  delete from public.questions where user_id = new.user_id and not used and was_correct is null;
  return new;
end $$;
revoke execute on function drop_stale_questions() from public, anon, authenticated;
create trigger stale_questions after insert or update on settings for each row execute function drop_stale_questions();
