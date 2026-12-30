-- Accounts. Each company has its own documents, people, plan and limits, and nobody can read anything without one.

-- The visitors of the open demo go, with their uploads and questions. They were kept for a day at most.
delete from auth.users where is_anonymous;
delete from public.member;
delete from public.unanswered;
select cron.unschedule('clear-old-demos');
drop function clear_old_demos();
drop function choose_demo_role(text);

-- What each plan allows. src/lib/plans.ts has the same numbers with the prices, and a test compares the two.
create table plan (
  id text primary key,
  rank int not null unique,
  documents int not null,
  questions int not null, -- Each calendar month.
  people int not null,
  razorpay_plan text -- Set by scripts/razorpay-plans.ts. Test keys and live keys have different ones.
);
insert into plan (id, rank, documents, questions, people) values ('free', 0, 3, 20, 2), ('starter', 1, 25, 300, 5), ('business', 2, 100, 1500, 20);

create table account (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  samples boolean not null default true, -- Shows the invented company's documents until the account has its own.
  created_at timestamptz not null default now()
);

-- Everyone belongs to one account.
alter table member add column account_id uuid not null references account on delete cascade;
create index on member (account_id);

-- A row for each subscription at Razorpay, which has the final say. The app copies what it needs from there.
create table subscription (
  id text primary key, -- Razorpay's.
  account_id uuid not null references account on delete cascade,
  plan text not null references plan,
  status text not null default 'created',
  paid_until timestamptz, -- The end of the last month that was paid.
  ends boolean not null default false, -- Canceled, but runs until paid_until.
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create index on subscription (account_id);

-- One row for each question, for the monthly limit. The words aren't stored, only a hash that recognizes a repeat.
create table question (
  id bigint generated always as identity primary key,
  account_id uuid not null references account on delete cascade,
  hash text not null,
  counted boolean not null,
  asked_at timestamptz not null default now()
);
create index on question (account_id, asked_at);

-- A link that lets one person join. Only a hash of it is stored.
create table invite (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references account on delete cascade,
  role text not null check (role in ('staff', 'manager')),
  hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days'
);
create index on invite (account_id);

alter table plan enable row level security;
alter table account enable row level security;
alter table subscription enable row level security;
alter table question enable row level security;
alter table invite enable row level security;
revoke all on plan, account, subscription, question, invite from anon, authenticated;
grant select, insert, update, delete on plan, account, subscription, question, invite to service_role;

create function my_account() returns uuid language sql stable security definer set search_path = ''
as $$ select account_id from public.member where user_id = (select auth.uid()) $$;

create function sees_samples() returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select samples from public.account where id = public.my_account()), false) $$;

-- The best plan that is paid for, or free. A late renewal gets three days before the limits drop.
create function account_plan(p_account uuid) returns text language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select s.plan from public.subscription s join public.plan p on p.id = s.plan
    where s.account_id = p_account and s.paid_until + case when s.status in ('active', 'pending') and not s.ends then interval '3 days' else interval '0' end > now()
    order by p.rank desc limit 1
  ), 'free')
$$;

-- The first of the month in India, where the customers are.
create function month_start() returns timestamptz language sql stable set search_path = ''
as $$ select date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' $$;

-- Documents belong to an account now, and only signed-in members can read any. The policies on document_file, block,
-- passage and passage_meaning still look documents up through this one.
drop policy readable on document;
alter table document drop column owner_id;
alter table document add column account_id uuid references account on delete cascade;
alter table document add check ((account_id is null) = (slug is not null));
alter table document add unique (account_id, sha256);
create policy readable on document for select to authenticated using (
  (account_id = (select public.my_account()) or (account_id is null and (select public.sees_samples())))
  and (audience = 'staff' or (select public.my_role()) = 'manager')
);
alter policy readable on document_file to authenticated;
alter policy readable on block to authenticated;
alter policy readable on passage to authenticated;
alter policy readable on passage_meaning to authenticated;
revoke select on document, document_file, block, passage, passage_meaning from anon;
revoke execute on function search_passages(text, extensions.vector, int, text), my_role() from anon;

-- Everything the pages show about the person who is signed in. The account is null until they start or join one.
create function my_workspace() returns table (
  email text, account_id uuid, name text, role text, samples boolean, plan text,
  documents int, document_limit int, questions int, question_limit int, people int, people_limit int, renewal_due boolean
) language sql stable security definer set search_path = ''
as $$
  select u.email::text, a.id, a.name, m.role, a.samples, p.id,
    (select count(*)::int from public.document d where d.account_id = a.id), p.documents,
    (select count(*)::int from public.question q where q.account_id = a.id and q.counted and q.asked_at >= public.month_start()), p.questions,
    (select count(*)::int from public.member x where x.account_id = a.id), p.people,
    exists (select 1 from public.subscription s where s.account_id = a.id and s.status in ('active', 'pending') and s.paid_until < now() and s.synced_at < now() - interval '10 minutes')
  from auth.users u
  left join public.member m on m.user_id = u.id
  left join public.account a on a.id = m.account_id
  left join public.plan p on p.id = public.account_plan(a.id)
  where u.id = auth.uid()
$$;

create function start_account(p_name text) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null then raise exception 'not_found'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text)); -- Two clicks make one account.
  if public.my_account() is not null then return; end if;
  insert into public.account (name) values (trim(p_name)) returning id into v_id;
  insert into public.member (user_id, account_id, role) values (me, v_id, 'manager');
end $$;

create function show_samples(p_show boolean) returns void language sql security definer set search_path = ''
as $$ update public.account set samples = p_show where id = public.my_account() and public.my_role() = 'manager' $$;

-- Only managers add, retry and delete documents. Staff read them and ask.
drop function add_document(text, text, text, bytea, text);
create function add_document(p_filename text, p_kind text, p_sha256 text, p_bytes bytea, p_audience text default 'staff') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_account uuid := public.my_account(); v_id uuid;
begin
  if v_account is null or public.my_role() <> 'manager' then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('add_document')); -- Uploads at the same moment can't slip past the limits together.
  if exists (select 1 from public.document where account_id = v_account and sha256 = p_sha256) then raise exception 'duplicate'; end if;
  if (select count(*) from public.document where account_id = v_account) >= (select documents from public.plan where id = public.account_plan(v_account))
  then raise exception 'too_many'; end if;
  -- 300 MB for all accounts together. Supabase's free plan stops accepting changes at 500 MB.
  if (select coalesce(sum(size), 0) from public.document where account_id is not null) + octet_length(p_bytes) > 314572800 then raise exception 'full'; end if;
  insert into public.document (account_id, filename, title, kind, size, sha256, audience)
  values (v_account, p_filename, p_filename, p_kind, octet_length(p_bytes), p_sha256, p_audience) returning id into v_id;
  insert into public.document_file values (v_id, p_bytes);
  return v_id;
end $$;

create or replace function retry_document(p_id uuid) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.document set status = 'processing', error = null, started_at = now()
  where id = p_id and account_id = public.my_account() and public.my_role() = 'manager'
    and (status = 'failed' or (status = 'processing' and started_at < now() - interval '2 minutes'));
  return found;
end $$;

create or replace function delete_document(p_id uuid) returns void language sql security definer set search_path = ''
as $$ delete from public.document where id = p_id and account_id = public.my_account() and public.my_role() = 'manager' $$;

-- The invented documents step aside once the account's first own document can be read, so they never mix into real answers.
create function hide_samples() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.document where account_id = new.account_id and status = 'ready' and id <> new.id)
  then update public.account set samples = false where id = new.account_id; end if;
  return null;
end $$;
create trigger hide_samples after update of status on document for each row
  when (new.account_id is not null and new.status = 'ready' and old.status <> 'ready') execute function hide_samples();

-- Questions without an answer belong to the account: anyone in it can add one, and its managers see them all.
drop policy managers on unanswered;
alter table unanswered drop column owner_id;
alter table unanswered add column account_id uuid not null references account on delete cascade;
create unique index on unanswered (account_id, lower(question));
create policy managers on unanswered for select to authenticated using (account_id = (select public.my_account()) and (select public.my_role()) = 'manager');

create or replace function log_unanswered(p_question text) returns void language plpgsql security definer set search_path = ''
as $$
declare v_account uuid := public.my_account();
begin
  if v_account is null or (select count(*) from public.unanswered where account_id = v_account) >= 100 then return; end if;
  insert into public.unanswered (account_id, question) values (v_account, p_question)
  on conflict (account_id, lower(question)) do update set times = public.unanswered.times + 1, asked_at = now();
end $$;

create or replace function dismiss_unanswered(p_id bigint) returns void language sql security definer set search_path = ''
as $$ delete from public.unanswered where id = p_id and account_id = public.my_account() and public.my_role() = 'manager' $$;

-- Counts a question before it is asked. Returns its ID, or nothing if the month's questions are used up.
-- The same question again within 15 minutes is free, so reloading a page costs nothing.
create function start_question(p_question text) returns bigint language plpgsql security definer set search_path = ''
as $$
declare v_account uuid := public.my_account(); v_hash text := encode(sha256(convert_to(lower(trim(p_question)), 'UTF8')), 'hex'); v_repeat boolean; v_id bigint;
begin
  if v_account is null then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('question ' || v_account)); -- Questions at the same moment can't slip past together.
  v_repeat := exists (select 1 from public.question where account_id = v_account and hash = v_hash and counted and asked_at > now() - interval '15 minutes');
  if not v_repeat and (select count(*) from public.question where account_id = v_account and counted and asked_at >= public.month_start())
    >= (select questions from public.plan where id = public.account_plan(v_account)) then return null; end if;
  insert into public.question (account_id, hash, counted) values (v_account, v_hash, not v_repeat) returning id into v_id;
  return v_id;
end $$;

-- Gives a question back when the app couldn't answer it for a reason of its own.
create function uncount_question(p_id bigint) returns void language sql security definer set search_path = ''
as $$ update public.question set counted = false where id = p_id $$;

-- People.
create function my_team() returns table (user_id uuid, email text, role text, is_me boolean) language sql stable security definer set search_path = ''
as $$
  select m.user_id, u.email::text, m.role, m.user_id = auth.uid() from public.member m join auth.users u on u.id = m.user_id
  where m.account_id = public.my_account() and public.my_role() = 'manager' order by m.role, u.email
$$;

create function my_invites() returns table (id uuid, role text, expires_at timestamptz) language sql stable security definer set search_path = ''
as $$ select id, role, expires_at from public.invite where account_id = public.my_account() and public.my_role() = 'manager' and expires_at > now() order by expires_at $$;

create function invite_hash(p_token text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_token, 'UTF8')), 'hex') $$;

-- Returns the secret part of the link. It can't be read again.
create function create_invite(p_role text) returns text language plpgsql security definer set search_path = ''
as $$
declare v_account uuid := public.my_account(); v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if v_account is null or public.my_role() <> 'manager' then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('people ' || v_account));
  if (select count(*) from public.member where account_id = v_account) + (select count(*) from public.invite where account_id = v_account and expires_at > now())
    >= (select people from public.plan where id = public.account_plan(v_account)) then raise exception 'too_many'; end if;
  insert into public.invite (account_id, role, hash) values (v_account, p_role, public.invite_hash(v_token));
  return v_token;
end $$;

create function cancel_invite(p_id uuid) returns void language sql security definer set search_path = ''
as $$ delete from public.invite where id = p_id and account_id = public.my_account() and public.my_role() = 'manager' $$;

-- Who an invite is from, for someone who holds the link.
create function read_invite(p_token text) returns table (name text, role text) language sql stable security definer set search_path = ''
as $$ select a.name, i.role from public.invite i join public.account a on a.id = i.account_id where i.hash = public.invite_hash(p_token) and i.expires_at > now() $$;

create function accept_invite(p_token text) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); v public.invite;
begin
  if me is null then raise exception 'not_allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text));
  if public.my_account() is not null then raise exception 'has_account'; end if;
  select * into v from public.invite where hash = public.invite_hash(p_token) and expires_at > now() for update;
  if not found then raise exception 'not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('people ' || v.account_id));
  if (select count(*) from public.member where account_id = v.account_id) >= (select people from public.plan where id = public.account_plan(v.account_id)) then raise exception 'too_many'; end if;
  insert into public.member (user_id, account_id, role) values (me, v.account_id, v.role);
  delete from public.invite where id = v.id;
end $$;

create function remove_member(p_user uuid) returns void language sql security definer set search_path = ''
as $$ delete from public.member where user_id = p_user and user_id <> auth.uid() and account_id = public.my_account() and public.my_role() = 'manager' $$;

-- Copies a subscription from Razorpay. Messages can arrive twice or out of order, so the app always sends the current state.
create function save_subscription(p_id text, p_account uuid, p_plan text, p_status text, p_current_end timestamptz) returns void
language sql security definer set search_path = ''
as $$
  insert into public.subscription as s (id, account_id, plan, status, paid_until)
  select p_id, a.id, p_plan, p_status, case when p_status = 'active' then p_current_end end from public.account a where a.id = p_account
  on conflict (id) do update set status = excluded.status, paid_until = greatest(s.paid_until, excluded.paid_until), synced_at = now()
$$;

create function tidy() returns void language sql security definer set search_path = ''
as $$
  delete from public.question where asked_at < now() - interval '90 days';
  delete from public.invite where expires_at < now();
  delete from public.subscription where status in ('created', 'expired') and created_at < now() - interval '3 days';
$$;
select cron.schedule('tidy', '23 21 * * *', 'select public.tidy()');

-- Nothing is open to the outside unless it is named here.
revoke execute on function my_account(), sees_samples(), account_plan(uuid), month_start(), my_workspace(), start_account(text), show_samples(boolean),
  add_document(text, text, text, bytea, text), hide_samples(), start_question(text), uncount_question(bigint), my_team(), my_invites(), invite_hash(text),
  create_invite(text), cancel_invite(uuid), read_invite(text), accept_invite(text), remove_member(uuid), save_subscription(text, uuid, text, text, timestamptz), tidy()
  from public, anon, authenticated;
grant execute on function my_account(), sees_samples(), my_workspace(), start_account(text), show_samples(boolean), add_document(text, text, text, bytea, text),
  start_question(text), my_team(), my_invites(), create_invite(text), cancel_invite(uuid), accept_invite(text), remove_member(uuid) to authenticated;
grant execute on function read_invite(text) to anon, authenticated;
grant execute on function uncount_question(bigint), save_subscription(text, uuid, text, text, timestamptz), account_plan(uuid) to service_role;
