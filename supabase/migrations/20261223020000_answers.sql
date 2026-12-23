-- What written answers cost, for the limits and the monthly spending cap. Questions and answers aren't stored.
create table ai_use (
  id bigint generated always as identity primary key,
  client text not null, -- A hash of the address.
  cost_micros bigint not null check (cost_micros >= 0), -- Millionths of a US dollar.
  created_at timestamptz not null default now()
);
create index on ai_use (created_at);
create index on ai_use (client, created_at);
alter table ai_use enable row level security;
revoke all on ai_use from anon, authenticated;

-- Sets aside the most a request could cost before it is sent. Returns its ID, or which limit was reached.
create function begin_ai_use(p_client text, p_reserve bigint, p_client_limit int, p_day_limit int, p_month_cap bigint)
returns table (id bigint, refused text) language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('ai_use')); -- Requests at the same moment can't slip past together.
  if (select count(*) from public.ai_use u where u.client = p_client and u.created_at > now() - interval '1 day') >= p_client_limit then
    return query select null::bigint, 'client';
  elsif (select count(*) from public.ai_use u where u.created_at > now() - interval '1 day') >= p_day_limit then
    return query select null::bigint, 'day';
  elsif (select coalesce(sum(u.cost_micros), 0) from public.ai_use u where u.created_at >= date_trunc('month', now())) + p_reserve > p_month_cap then
    return query select null::bigint, 'month';
  else
    return query insert into public.ai_use as u (client, cost_micros) values (p_client, p_reserve) returning u.id, null::text;
  end if;
end $$;

-- Swaps the amount set aside for the real cost.
create function finish_ai_use(p_id bigint, p_cost bigint) returns void language sql security definer set search_path = ''
as $$ update public.ai_use set cost_micros = p_cost where id = p_id $$;

revoke execute on function begin_ai_use(text, bigint, int, int, bigint), finish_ai_use(bigint, bigint) from public, anon, authenticated;
grant execute on function begin_ai_use(text, bigint, int, int, bigint), finish_ai_use(bigint, bigint) to service_role;
