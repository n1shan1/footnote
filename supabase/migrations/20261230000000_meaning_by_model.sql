-- Search by meaning can now use different models, such as one on NVIDIA NIM or the small one built into Supabase.
-- Numbers from two models can't be compared, so every row says which model made it, and a search only looks at its own.
-- A passage can have rows for several models. A new model can then be added while the old one still answers.

create table passage_meaning (
  passage_id bigint not null references passage on delete cascade,
  model text not null check (length(model) between 1 and 200),
  embedding extensions.vector(384) not null,
  primary key (passage_id, model)
);
alter table passage_meaning enable row level security;
revoke all on passage_meaning from anon, authenticated;
grant select on passage_meaning to anon, authenticated;
-- Follows the rule on passage, which follows the one on document.
create policy readable on passage_meaning for select to anon, authenticated using (passage_id in (select id from public.passage));

insert into passage_meaning select id, 'gte-small', embedding from passage;
alter table passage drop column embedding;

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
  -- The ids are taken first, so each passage and its numbers get the same one.
  with item as materialized (
    select nextval(pg_get_serial_sequence('public.passage', 'id')) as id, b from jsonb_array_elements(p -> 'passages') b
  ), saved as (
    insert into public.passage (id, document_id, first_block, last_block, section, page, line, body, words) overriding system value
    select i.id, p_document, (b ->> 'first')::int, (b ->> 'last')::int, s.section, (b ->> 'page')::int, (b ->> 'line')::int, b ->> 'body',
      setweight(to_tsvector('english', v_title || ' ' || array_to_string(s.section, ' ')), 'B') || setweight(to_tsvector('english', b ->> 'body'), 'A')
    from item i, lateral (select array(select jsonb_array_elements_text(b -> 'section')) as section) s
  )
  insert into public.passage_meaning (passage_id, model, embedding)
  select id, p ->> 'model', (b ->> 'embedding')::extensions.vector(384) from item;
  update public.document set status = 'ready', error = null, title = v_title, page_count = (p ->> 'pageCount')::int,
    empty_pages = array(select jsonb_array_elements_text(p -> 'emptyPages')::int)
  where id = p_document;
end $$;

-- Joins two ranked lists, as before. The list by meaning needs the numbers and the name of the model that made them.
-- A passage without a row for that model can still be found by its words. Its similarity is then empty.
drop function search_passages(text, extensions.vector, int);
create function search_passages(p_query text, p_embedding extensions.vector(384) default null, p_limit int default 5, p_model text default null)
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
  ), meaning as materialized (
    select m.passage_id as id, m.embedding operator(extensions.<=>) p_embedding as distance
    from public.passage_meaning m where m.model = p_model and p_embedding is not null
  ), by_meaning as (
    select r.id, row_number() over (order by m.distance, r.id) as place from readable r join meaning m on m.id = r.id order by place limit 30
  ), scored as (
    -- A replaced policy counts as three places lower. It can still be found, because old agreements keep old terms.
    select id, sum(1.0 / (60 + place + case when r.out_of_date then 3 else 0 end)) as score
    from (select * from by_word union all select * from by_meaning) both_lists join readable r using (id) group by id
  )
  select r.id, r.document_id, r.title, r.kind, r.out_of_date, r.section, r.page, r.line, r.first_block, r.last_block, r.body, (1 - m.distance)::real
  from scored s join readable r on r.id = s.id left join meaning m on m.id = r.id
  order by s.score desc, r.id
  limit least(greatest(p_limit, 1), 20);
$$;

-- For scripts/index-passages.ts, which fills in what a model hasn't read yet.
create function passages_without(p_model text, p_limit int default 100)
returns table (id bigint, title text, section text[], body text) language sql stable security definer set search_path = ''
as $$
  select p.id, d.title, p.section, p.body from public.passage p join public.document d on d.id = p.document_id
  where not exists (select 1 from public.passage_meaning m where m.passage_id = p.id and m.model = p_model)
  order by p.id limit p_limit
$$;

revoke execute on function save_extraction(uuid, jsonb), search_passages(text, extensions.vector, int, text), passages_without(text, int) from public, anon, authenticated;
grant execute on function search_passages(text, extensions.vector, int, text) to anon, authenticated, service_role;
grant execute on function save_extraction(uuid, jsonb), passages_without(text, int) to service_role;
