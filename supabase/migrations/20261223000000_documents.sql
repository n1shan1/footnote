-- Documents, their original files, and the text taken from them.
-- A document with no owner is a company sample that everyone can read. Uploads are private to the visitor.

create table document (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users on delete cascade,
  slug text unique, -- Samples only.
  filename text not null check (length(filename) between 1 and 200),
  title text not null check (length(title) between 1 and 200),
  topic text,
  kind text not null check (kind in ('pdf', 'docx', 'md')),
  size int not null,
  sha256 text not null,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,
  page_count int, -- Word and Markdown files have no fixed pages.
  empty_pages int[] not null default '{}',
  effective_on date,
  replaced_by uuid references document on delete set null,
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((owner_id is null) = (slug is not null)),
  unique (owner_id, sha256)
);

-- Kept in the database, not in file storage, so deleting a demo always deletes its files too.
create table document_file (
  document_id uuid primary key references document on delete cascade,
  bytes bytea not null check (octet_length(bytes) <= 5242880)
);

-- The smallest piece that can be cited. Page, line and section say where it came from.
create table block (
  id bigint generated always as identity primary key,
  document_id uuid not null references document on delete cascade,
  position int not null,
  kind text not null check (kind in ('heading', 'paragraph', 'item', 'row', 'repeated')),
  text text not null check (length(text) between 1 and 10000),
  section text[] not null,
  page int,
  line int,
  unique (document_id, position)
);

alter table document enable row level security;
alter table document_file enable row level security;
alter table block enable row level security;
revoke all on document, document_file, block from anon, authenticated;
grant select on document, document_file, block to anon, authenticated;

create policy readable on document for select to anon, authenticated using (owner_id is null or owner_id = (select auth.uid()));
-- These two follow the rule above, because the subquery is limited by it.
create policy readable on document_file for select to anon, authenticated using (document_id in (select id from public.document));
create policy readable on block for select to anon, authenticated using (document_id in (select id from public.document));

create function add_document(p_filename text, p_kind text, p_sha256 text, p_bytes bytea) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null then raise exception 'not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('add_document')); -- Uploads at the same moment can't slip past the limits together.
  if exists (select 1 from public.document where owner_id = me and sha256 = p_sha256) then raise exception 'duplicate'; end if;
  if (select count(*) from public.document where owner_id = me) >= 10 then raise exception 'too_many'; end if;
  if (select coalesce(sum(size), 0) from public.document where owner_id is not null) + octet_length(p_bytes) > 1073741824 then raise exception 'full'; end if;
  insert into public.document (owner_id, filename, title, kind, size, sha256)
  values (me, p_filename, p_filename, p_kind, octet_length(p_bytes), p_sha256) returning id into v_id;
  insert into public.document_file values (v_id, p_bytes);
  return v_id;
end $$;

-- True if the caller may try again: the document failed, or its reader stopped part way.
create function retry_document(p_id uuid) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.document set status = 'processing', error = null, started_at = now()
  where id = p_id and owner_id = auth.uid() and (status = 'failed' or (status = 'processing' and started_at < now() - interval '2 minutes'));
  return found;
end $$;

create function delete_document(p_id uuid) returns void language sql security definer set search_path = ''
as $$ delete from public.document where id = p_id and owner_id = auth.uid() $$;

-- All of the text is saved, or none of it.
create function save_extraction(p_document uuid, p jsonb) returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.document where id = p_document for update;
  if not found then return; end if; -- Deleted while it was being read.
  delete from public.block where document_id = p_document;
  insert into public.block (document_id, position, kind, text, section, page, line)
  select p_document, n, b ->> 'kind', b ->> 'text', array(select jsonb_array_elements_text(b -> 'section')), (b ->> 'page')::int, (b ->> 'line')::int
  from jsonb_array_elements(p -> 'blocks') with ordinality x (b, n);
  update public.document set status = 'ready', error = null, title = coalesce(p ->> 'title', title), page_count = (p ->> 'pageCount')::int,
    empty_pages = array(select jsonb_array_elements_text(p -> 'emptyPages')::int)
  where id = p_document;
end $$;

-- How many visitors' demos one address has started. The address is hashed before it gets here.
create table demo_start (client text not null, created_at timestamptz not null default now());
create index on demo_start (client, created_at);
alter table demo_start enable row level security;
revoke all on demo_start from anon, authenticated;

create function allow_demo_start(p_client text, p_limit int) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_client));
  delete from public.demo_start where created_at < now() - interval '1 day';
  if (select count(*) from public.demo_start where client = p_client and created_at > now() - interval '1 hour') >= p_limit
  then return false; end if;
  insert into public.demo_start (client) values (p_client);
  return true;
end $$;

-- Uploads last a day. Deleting the visitor deletes their documents.
create function clear_old_demos() returns void language sql security definer set search_path = ''
as $$ delete from auth.users where is_anonymous and created_at < now() - interval '24 hours' $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function add_document(text, text, text, bytea), retry_document(uuid), delete_document(uuid) to authenticated;
grant execute on function save_extraction(uuid, jsonb), allow_demo_start(text, int), clear_old_demos() to service_role;

create extension if not exists pg_cron;
select cron.schedule('clear-old-demos', '23 * * * *', 'select public.clear_old_demos()');
