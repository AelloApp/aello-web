alter table materials add column empty_batches int not null default 0;
update questions set retired = false where retired;
