-- Search by keyword and by meaning. Both run as the visitor, so row-level security decides what can be found.

create extension if not exists vector with schema extensions;

-- A few neighboring blocks from one section and one page: enough text to answer a question, with an exact source.
create table passage (
  id bigint generated always as identity primary key,
  document_id uuid not null references document on delete cascade,
  first_block int not null, -- Positions in block, headings left out.
  last_block int not null check (last_block >= first_block),
  section text[] not null,
  page int,
  line int,
  body text not null check (length(body) between 1 and 1000),
  embedding extensions.vector(384) not null,
  words tsvector not null -- Set from the title, headings and text by save_extraction.
);
create index on passage (document_id);
create index on passage using gin (words);

alter table passage enable row level security;
revoke all on passage from anon, authenticated;
grant select on passage to anon, authenticated;
create policy readable on passage for select to anon, authenticated using (document_id in (select id from public.document));

create or replace function save_extraction(p_document uuid, p jsonb) returns void language plpgsql security definer set search_path = ''
as $$
declare v_title text;
begin
  select coalesce(p ->> 'title', title) into v_title from public.document where id = p_document for update;
  if not found then return; end if; -- Deleted while it was being read.
  delete from public.block where document_id = p_document;
  delete from public.passage where document_id = p_document;
  insert into public.block (document_id, position, kind, text, section, page, line)
  select p_document, n, b ->> 'kind', b ->> 'text', array(select jsonb_array_elements_text(b -> 'section')), (b ->> 'page')::int, (b ->> 'line')::int
  from jsonb_array_elements(p -> 'blocks') with ordinality x (b, n);
  insert into public.passage (document_id, first_block, last_block, section, page, line, body, embedding, words)
  select p_document, (b ->> 'first')::int, (b ->> 'last')::int, s.section, (b ->> 'page')::int, (b ->> 'line')::int, b ->> 'body',
    (b ->> 'embedding')::extensions.vector(384),
    setweight(to_tsvector('english', v_title || ' ' || array_to_string(s.section, ' ')), 'B') || setweight(to_tsvector('english', b ->> 'body'), 'A')
  from jsonb_array_elements(p -> 'passages') b, lateral (select array(select jsonb_array_elements_text(b -> 'section')) as section) s;
  update public.document set status = 'ready', error = null, title = v_title, page_count = (p ->> 'pageCount')::int,
    empty_pages = array(select jsonb_array_elements_text(p -> 'emptyPages')::int)
  where id = p_document;
end $$;

-- Joins two ranked lists. A passage gets points for its place in each, so one that does well in both comes first.
-- Without an embedding it searches by keyword only.
create function search_passages(p_query text, p_embedding extensions.vector(384) default null, p_limit int default 5)
returns table (passage_id bigint, document_id uuid, title text, kind text, out_of_date boolean, section text[], page int, line int, first_block int, last_block int, body text, similarity real)
language sql stable set search_path = ''
as $$
  with readable as materialized (
    select p.*, d.title, d.kind, d.replaced_by is not null as out_of_date from public.passage p join public.document d on d.id = p.document_id where d.status = 'ready'
  ), query as (
    -- Any of the words may match. Questions rarely use every word that the answer does.
    select string_agg(quote_literal(lexeme), ' | ')::tsquery as q from unnest(to_tsvector('english', left(p_query, 300)))
  ), by_word as (
    select r.id, row_number() over (order by ts_rank(r.words, q.q, 1) desc, r.id) as place from readable r, query q where r.words @@ q.q order by place limit 30
  ), by_meaning as (
    select r.id, row_number() over (order by r.embedding operator(extensions.<=>) p_embedding, r.id) as place from readable r where p_embedding is not null order by place limit 30
  ), scored as (
    -- A replaced policy counts as three places lower. It can still be found, because old agreements keep old terms.
    select id, sum(1.0 / (60 + place + case when r.out_of_date then 3 else 0 end)) as score
    from (select * from by_word union all select * from by_meaning) both_lists join readable r using (id) group by id
  )
  select r.id, r.document_id, r.title, r.kind, r.out_of_date, r.section, r.page, r.line, r.first_block, r.last_block, r.body,
    (1 - (r.embedding operator(extensions.<=>) p_embedding))::real
  from scored s join readable r on r.id = s.id
  order by s.score desc, r.id
  limit least(greatest(p_limit, 1), 20);
$$;

-- The same hourly limit now covers searches as well as new visitors.
alter table demo_start rename to recent_use;
drop function allow_demo_start(text, int);
create function allow_use(p_client text, p_limit int) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_client));
  delete from public.recent_use where created_at < now() - interval '1 hour';
  if (select count(*) from public.recent_use where client = p_client) >= p_limit then return false; end if;
  insert into public.recent_use (client) values (p_client);
  return true;
end $$;

revoke execute on function save_extraction(uuid, jsonb), search_passages(text, extensions.vector, int), allow_use(text, int) from public, anon, authenticated;
grant execute on function search_passages(text, extensions.vector, int) to anon, authenticated, service_role;
grant execute on function save_extraction(uuid, jsonb), allow_use(text, int) to service_role;
