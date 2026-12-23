-- Staff and manager roles, and the admin page.

create table member (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('staff', 'manager'))
);
alter table member enable row level security;
revoke all on member from anon, authenticated;

-- Anyone without a row is staff.
create function my_role() returns text language sql stable security definer set search_path = ''
as $$ select coalesce((select role from public.member where user_id = (select auth.uid())), 'staff') $$;

-- Demo visitors may try both roles. A real account's role can be changed only with the server's key.
create function choose_demo_role(p_role text) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and is_anonymous) then raise exception 'not_allowed'; end if;
  insert into public.member values (auth.uid(), p_role) on conflict (user_id) do update set role = excluded.role;
end $$;

alter table document add column audience text not null default 'staff' check (audience in ('staff', 'manager'));

-- One rule for everything. The policies on document_file, block and passage look documents up through this one,
-- and search runs as the visitor, so a manager document is gone before anything is ranked or sent to a model.
alter policy readable on document using (
  (owner_id is null or owner_id = (select auth.uid())) and (audience = 'staff' or (select public.my_role()) = 'manager')
);

drop function add_document(text, text, text, bytea);
create function add_document(p_filename text, p_kind text, p_sha256 text, p_bytes bytea, p_audience text default 'staff') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null then raise exception 'not_found'; end if;
  if p_audience <> 'staff' and public.my_role() <> 'manager' then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('add_document')); -- Uploads at the same moment can't slip past the limits together.
  if exists (select 1 from public.document where owner_id = me and sha256 = p_sha256) then raise exception 'duplicate'; end if;
  if (select count(*) from public.document where owner_id = me) >= 10 then raise exception 'too_many'; end if;
  if (select coalesce(sum(size), 0) from public.document where owner_id is not null) + octet_length(p_bytes) > 1073741824 then raise exception 'full'; end if;
  insert into public.document (owner_id, filename, title, kind, size, sha256, audience)
  values (me, p_filename, p_filename, p_kind, octet_length(p_bytes), p_sha256, p_audience) returning id into v_id;
  insert into public.document_file values (v_id, p_bytes);
  return v_id;
end $$;

create or replace function retry_document(p_id uuid) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.document set status = 'processing', error = null, started_at = now()
  where id = p_id and owner_id = auth.uid() and (audience = 'staff' or public.my_role() = 'manager')
    and (status = 'failed' or (status = 'processing' and started_at < now() - interval '2 minutes'));
  return found;
end $$;

create or replace function delete_document(p_id uuid) returns void language sql security definer set search_path = ''
as $$ delete from public.document where id = p_id and owner_id = auth.uid() and (audience = 'staff' or public.my_role() = 'manager') $$;

-- Questions the documents didn't answer, so a manager can see what to write next.
-- A visitor's questions are private to them and go when they do.
create table unanswered (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users on delete cascade,
  question text not null check (length(question) between 1 and 300),
  times int not null default 1,
  asked_at timestamptz not null default now()
);
create unique index on unanswered (owner_id, lower(question));
alter table unanswered enable row level security;
revoke all on unanswered from anon, authenticated;
grant select on unanswered to authenticated;
create policy managers on unanswered for select to authenticated using (owner_id = (select auth.uid()) and (select public.my_role()) = 'manager');

create function log_unanswered(p_question text) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or (select count(*) from public.unanswered where owner_id = auth.uid()) >= 100 then return; end if;
  insert into public.unanswered (owner_id, question) values (auth.uid(), p_question)
  on conflict (owner_id, lower(question)) do update set times = public.unanswered.times + 1, asked_at = now();
end $$;

create function dismiss_unanswered(p_id bigint) returns void language sql security definer set search_path = ''
as $$ delete from public.unanswered where id = p_id and owner_id = auth.uid() and public.my_role() = 'manager' $$;

revoke execute on function my_role(), choose_demo_role(text), add_document(text, text, text, bytea, text), log_unanswered(text), dismiss_unanswered(bigint) from public, anon, authenticated;
grant execute on function my_role() to anon, authenticated, service_role; -- The policies call it.
grant execute on function choose_demo_role(text), add_document(text, text, text, bytea, text), log_unanswered(text), dismiss_unanswered(bigint) to authenticated;
