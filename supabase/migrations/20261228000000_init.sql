create table blocked_sites(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  domain text not null, unique(user_id, domain));
create table materials(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, path text not null, created_at timestamptz default now());
create table questions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  material_id uuid not null references materials on delete cascade,
  question text not null, options jsonb not null, answer int not null,
  used boolean not null default false);
create table progress(
  user_id uuid primary key references auth.users on delete cascade,
  correct int not null default 0);
alter table blocked_sites enable row level security;
alter table materials enable row level security;
alter table questions enable row level security; -- no policies: answers stay server-side
alter table progress enable row level security;
create policy own on blocked_sites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on materials for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and path like auth.uid()::text || '/%');
grant select, insert, delete on blocked_sites, materials to authenticated;
grant all on blocked_sites, materials, questions, progress to service_role;
insert into storage.buckets(id, name, public, file_size_limit) values ('materials','materials',false,10485760);
create policy own_files on storage.objects for all to authenticated
  using (bucket_id='materials' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='materials' and (storage.foldername(name))[1]=auth.uid()::text);
