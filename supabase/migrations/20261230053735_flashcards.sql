alter table materials add column instructions text not null default '' check (length(instructions) <= 1000);
grant update (instructions) on materials to authenticated;
create table flashcards(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  material_id uuid not null references materials on delete cascade,
  front text not null, back text not null);
alter table flashcards enable row level security;
create policy own on flashcards for select to authenticated using (user_id = auth.uid());
grant select on flashcards to authenticated;
grant all on flashcards to service_role;
create function drop_material_output() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.instructions is distinct from old.instructions then
    delete from public.questions where material_id = new.id and not used and was_correct is null;
    delete from public.flashcards where material_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function drop_material_output() from public, anon, authenticated;
create trigger material_instructions after update on materials for each row execute function drop_material_output();
