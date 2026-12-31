create table image_log(id bigint generated always as identity primary key, user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now());
alter table image_log enable row level security;
grant all on image_log to service_role;
