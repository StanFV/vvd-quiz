-- VVD-quiz. Alles staat in het schema "quiz", dat niet via de API zichtbaar is.
-- De app praat alleen met vier functies in "public". Die controleren zelf het teamtoken of de quizmastercode.
create extension if not exists fuzzystrmatch with schema extensions;
create schema if not exists quiz;
revoke all on schema quiz from public;

create table quiz.questions (
  qid int primary key, type text not null, max int not null, pub jsonb not null, ans jsonb not null);
create table quiz.steps (
  idx int primary key, kind text not null, theme text not null, qid int references quiz.questions, subs int not null default 0, pub jsonb not null default '{}');
create table quiz.state (
  id int primary key default 1 check (id = 1), idx int not null default 0, sub int not null default 0,
  rev int not null default 1, deadline timestamptz, code_hash text not null);
create table quiz.teams (
  id uuid primary key default gen_random_uuid(), token uuid not null unique default gen_random_uuid(),
  name text not null, created_at timestamptz not null default now(), seen_at timestamptz not null default now());
create unique index teams_name_key on quiz.teams (lower(name));
create table quiz.answers (
  team_id uuid not null references quiz.teams on delete cascade, qid int not null references quiz.questions,
  value jsonb not null, hits jsonb not null default '[]', sub int not null default 0, updated_at timestamptz not null default now(), primary key (team_id, qid));
create table quiz.overrides (
  team_id uuid not null references quiz.teams on delete cascade, qid int not null references quiz.questions,
  points int not null, primary key (team_id, qid));
create index answers_qid on quiz.answers (qid);
create index overrides_qid on quiz.overrides (qid);
alter table quiz.questions enable row level security;
alter table quiz.steps enable row level security;
alter table quiz.state enable row level security;
alter table quiz.teams enable row level security;
alter table quiz.answers enable row level security;
alter table quiz.overrides enable row level security;

create function quiz.norm(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(lower(coalesce(t,'')), 'áàäâãéèëêíìïîóòöôõúùüûçñșşțţăğ', 'aaaaaeeeeiiiiooooouuuucnssttag'), '[^a-z0-9]', '', 'g') $$;

-- Klopt een ingevuld antwoord bij dit onderdeel? Kleine typfouten mogen, behalve bij korte antwoorden en getallen.
create function quiz.hit(v text, part jsonb) returns boolean language sql stable set search_path = '' as $$
  select quiz.norm(v) <> '' and (
    coalesce(quiz.norm(v) ~ (part->>'re'), false)
    or exists (select 1 from jsonb_array_elements_text(coalesce(part->'any','[]')) a
      where quiz.norm(a) = quiz.norm(v)
        or (quiz.norm(a) !~ '[0-9]' and length(quiz.norm(a)) >= 5
            and extensions.levenshtein(left(quiz.norm(v),100), quiz.norm(a)) <= length(quiz.norm(a)) / 5))) $$;

create function quiz.hits(v jsonb, ans jsonb) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(
    case when coalesce((ans->>'loose')::boolean, false)
      then exists (select 1 from jsonb_array_elements_text(v) x where quiz.hit(x, p.part))
      else quiz.hit(v->>(p.n::int - 1), p.part) end order by p.n), '[]')
  from jsonb_array_elements(coalesce(ans->'parts','[]')) with ordinality p(part, n) $$;

create function quiz.num(v text) returns int language sql immutable set search_path = '' as $$
  select nullif(left(regexp_replace(coalesce(v,''), '[^0-9]', '', 'g'), 8), '')::int $$;

create function quiz.results() returns table (team_id uuid, qid int, hits jsonb, cnt int, auto int, points int, manual boolean)
language sql stable set search_path = '' as $$
  with g as (
    select t.id as team_id, q.qid, q.type, a.sub, coalesce(a.hits, '[]') as hits,
      abs(quiz.num(a.value->>0) - (q.ans->>'number')::int) as dist
    from quiz.teams t cross join quiz.questions q
    left join quiz.answers a on a.team_id = t.id and a.qid = q.qid),
  c as (select g.*, (select count(*)::int from jsonb_array_elements(g.hits) h where h = 'true'::jsonb) as cnt from g),
  p as (select c.*, case c.type
      when 'hint' then case when c.cnt > 0 then 3 - c.sub else 0 end
      when 'list' then case when c.cnt > 0 and c.cnt = max(c.cnt) over (partition by c.qid) then 3 else 0 end
      when 'closest' then case when c.qid <> 99 and c.dist = min(c.dist) over (partition by c.qid) then 1 else 0 end
      else c.cnt end as auto from c)
  select p.team_id, p.qid, p.hits, p.cnt, p.auto, coalesce(o.points, p.auto), o.points is not null
  from p left join quiz.overrides o on o.team_id = p.team_id and o.qid = p.qid $$;

-- Welke vragen zijn al nagekeken op het scherm?
create function quiz.revealed(p_qid int, p_idx int) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from quiz.steps where kind = 'a' and qid = p_qid and idx <= p_idx) $$;

-- Tussenstand: alleen punten van vragen waarvan het antwoord al getoond is.
create function quiz.standings(p_idx int) returns table (team_id uuid, name text, points int, dist int, rank int)
language sql stable set search_path = '' as $$
  with s as (
    select t.id, t.name, coalesce(sum(r.points) filter (where quiz.revealed(r.qid, p_idx)), 0)::int as points,
      case when quiz.revealed(99, p_idx) then
        (select abs(quiz.num(a.value->>0) - (q.ans->>'number')::int) from quiz.answers a join quiz.questions q using (qid) where a.team_id = t.id and a.qid = 99) end as dist
    from quiz.teams t left join quiz.results() r on r.team_id = t.id group by t.id, t.name)
  select id, name, points, dist, rank() over (order by points desc, dist nulls last)::int from s $$;

create function quiz.tied(p_idx int) returns boolean language sql stable set search_path = '' as $$
  select count(*) > 1 from (select points, max(points) over () m from quiz.standings(p_idx)) x where points = m $$;

create function quiz.standings_json(p_idx int) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', team_id, 'name', name, 'points', points, 'rank', rank, 'dist', dist) order by rank, name), '[]') from quiz.standings(p_idx) $$;

create function quiz.step_json(st quiz.state) returns jsonb language sql stable set search_path = '' as $$
  select s.pub || jsonb_build_object('kind', s.kind, 'theme', s.theme, 'qid', s.qid)
    || case when q.qid is null then '{}' else jsonb_build_object('q',
        (q.pub || jsonb_build_object('type', q.type, 'max', q.max))
        || case when q.type = 'hint' and s.kind = 'q' then jsonb_build_object('hints',
             (select jsonb_agg(h order by n) from jsonb_array_elements(q.pub->'hints') with ordinality x(h, n) where n <= st.sub + 1)) else '{}' end) end
    || case when s.kind = 'a' then jsonb_build_object('ans', q.ans->'show') else '{}' end
  from quiz.steps s left join quiz.questions q on q.qid = s.qid where s.idx = st.idx $$;

create function public.quiz_join(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_name,'')), '\s+', ' ', 'g'); t uuid;
begin
  if length(n) < 2 or length(n) > 24 then return jsonb_build_object('error', 'Kies een teamnaam van 2 tot 24 tekens.'); end if;
  if (select count(*) from quiz.teams) >= 30 then return jsonb_build_object('error', 'De quiz zit vol.'); end if;
  insert into quiz.teams (name) values (n) on conflict do nothing returning token into t;
  if t is null then return jsonb_build_object('error', 'Deze teamnaam is al bezet. Kies een andere.'); end if;
  return jsonb_build_object('token', t);
end $$;

create function public.quiz_player(p_token uuid, p_rev int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t quiz.teams; st quiz.state; s quiz.steps; out jsonb; r record;
begin
  select * into t from quiz.teams where token = p_token;
  if t.id is null then return jsonb_build_object('error', 'no_team'); end if;
  if t.seen_at < now() - interval '8 seconds' then update quiz.teams set seen_at = now() where id = t.id; end if;
  select * into st from quiz.state;
  out := jsonb_build_object('rev', st.rev, 'left', extract(epoch from st.deadline - clock_timestamp()));
  if p_rev = st.rev then return out || '{"same":true}'; end if;
  select * into s from quiz.steps where idx = st.idx;
  out := out || jsonb_build_object('idx', st.idx, 'sub', st.sub, 'team', t.name, 'step', quiz.step_json(st));
  if s.qid is not null then
    out := out || jsonb_build_object('mine', (select value from quiz.answers where team_id = t.id and qid = s.qid),
      'locked', quiz.revealed(s.qid, st.idx));
    if s.kind = 'a' then
      select * into r from quiz.results() x where x.team_id = t.id and x.qid = s.qid;
      out := out || jsonb_build_object('hits', r.hits, 'cnt', r.cnt, 'points', r.points);
    end if;
  end if;
  if s.kind in ('stand', 'final') then
    out := out || jsonb_build_object('standings', quiz.standings_json(st.idx), 'me', t.id);
  end if;
  return out;
end $$;

create function public.quiz_answer(p_token uuid, p_qid int, p_value jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare tid uuid; st quiz.state; q quiz.questions; s quiz.steps;
begin
  select id into tid from quiz.teams where token = p_token;
  if tid is null then return '{"error":"no_team"}'; end if;
  if p_value is null or jsonb_typeof(p_value) <> 'array' or jsonb_array_length(p_value) > 60 or length(p_value::text) > 4000
    or exists (select 1 from jsonb_array_elements(p_value) e where jsonb_typeof(e) not in ('string','null')) then return '{"error":"ongeldig"}'; end if;
  select * into st from quiz.state for share;
  select * into s from quiz.steps where kind = 'q' and qid = p_qid;
  select * into q from quiz.questions where qid = p_qid;
  if s.idx is null or s.idx > st.idx or quiz.revealed(p_qid, st.idx) then return '{"error":"gesloten"}'; end if;
  if q.type = 'list' and (st.deadline is null or clock_timestamp() > st.deadline + interval '3 seconds') then return '{"error":"gesloten"}'; end if;
  if q.type = 'hint' then
    if quiz.norm(p_value->>0) = '' then return '{"error":"ongeldig"}'; end if;
    insert into quiz.answers (team_id, qid, value, hits, sub) values (tid, p_qid, p_value, quiz.hits(p_value, q.ans), case when s.idx = st.idx then st.sub else s.subs end) on conflict do nothing;
  else
    insert into quiz.answers (team_id, qid, value, hits) values (tid, p_qid, p_value, quiz.hits(p_value, q.ans))
      on conflict (team_id, qid) do update set value = excluded.value, hits = excluded.hits, updated_at = now();
  end if;
  return '{"ok":true}';
end $$;

create function public.quiz_master(p_code text, p_action text default 'state', p_arg jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; last int; ni int; ns int; cur int; tie_i int; fin int;
begin
  if p_action = 'state' then select * into st from quiz.state; else select * into st from quiz.state for update; end if;
  if st.code_hash is distinct from encode(sha256(convert_to(coalesce(p_code,''), 'UTF8')), 'hex') then
    perform pg_sleep(0.5); return '{"error":"code"}';
  end if;
  select * into s from quiz.steps where idx = st.idx;
  select max(idx) into last from quiz.steps;
  ni := st.idx; ns := st.sub;
  if p_action in ('next','prev') then
    -- Alleen doorgaan als het scherm van de quizmaster nog klopt: zo telt een dubbele tik maar één keer.
    if (p_arg->>'idx')::int = st.idx and (p_arg->>'sub')::int = st.sub then
      select min(idx) into tie_i from quiz.steps where qid = 99;
      select max(idx) into fin from quiz.steps where kind = 'final';
      if p_action = 'next' then
        if st.sub < s.subs then ns := st.sub + 1; elsif st.idx < last then ni := st.idx + 1; ns := 0; end if;
        if ni = tie_i and st.idx < tie_i and not quiz.tied(st.idx) then ni := fin; end if;
      else
        if st.sub > 0 then ns := st.sub - 1; elsif st.idx > 0 then ni := st.idx - 1; ns := (select subs from quiz.steps where idx = ni); end if;
        if st.idx = fin and ni >= tie_i and not quiz.tied(tie_i - 1) then ni := tie_i - 1; ns := 0; end if;
      end if;
    end if;
  elsif p_action = 'goto' then
    ni := greatest(0, least(last, (p_arg->>'idx')::int)); ns := 0;
  elsif p_action = 'points' then
    if p_arg->>'points' is null then
      delete from quiz.overrides where team_id = (p_arg->>'team')::uuid and qid = (p_arg->>'qid')::int;
    else
      insert into quiz.overrides select (p_arg->>'team')::uuid, q.qid, greatest(0, least(q.max, (p_arg->>'points')::int)) from quiz.questions q where q.qid = (p_arg->>'qid')::int
        on conflict (team_id, qid) do update set points = excluded.points;
    end if;
  elsif p_action = 'remove' then
    delete from quiz.teams where id = (p_arg->>'team')::uuid;
  elsif p_action = 'reset' then
    delete from quiz.teams where id is not null; ni := 0; ns := 0;
  end if;
  if p_action <> 'state' then
    if ni <> st.idx or ns <> st.sub then
      st.deadline := case when exists (select 1 from quiz.steps x join quiz.questions q using (qid) where x.idx = ni and x.kind = 'q' and q.type = 'list') and ns = 1
        then clock_timestamp() + interval '61 seconds'
        when p_action = 'next' then st.deadline end;
    end if;
    update quiz.state set idx = ni, sub = ns, deadline = st.deadline, rev = rev + 1 where id = 1 returning * into st;
    select * into s from quiz.steps where idx = st.idx;
  end if;
  return jsonb_build_object('idx', st.idx, 'sub', st.sub, 'rev', st.rev, 'last', last, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'step', quiz.step_json(st) || jsonb_build_object('subs', s.subs),
    'show', (select ans->'show' from quiz.questions where qid = s.qid),
    'steps', case when p_action = 'state' and coalesce((p_arg->>'full')::boolean, false) then
      (select jsonb_agg(jsonb_build_object('idx', x.idx, 'kind', x.kind, 'qid', x.qid, 'title', coalesce(q.pub->>'title', x.pub->>'title')) order by x.idx) from quiz.steps x left join quiz.questions q using (qid)) end,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'token', t.token, 'online', t.seen_at > now() - interval '20 seconds',
        'value', a.value, 'sub', a.sub, 'hits', r.hits, 'cnt', r.cnt, 'auto', r.auto, 'points', r.points, 'manual', r.manual) order by t.created_at), '[]')
      from quiz.teams t left join quiz.answers a on a.team_id = t.id and a.qid = s.qid
      left join (select * from quiz.results() z where z.qid = s.qid) r on r.team_id = t.id),
    'standings', quiz.standings_json(st.idx));
end $$;

revoke execute on all functions in schema quiz from public;
revoke execute on function public.quiz_join(text), public.quiz_player(uuid,int), public.quiz_answer(uuid,int,jsonb), public.quiz_master(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.quiz_join(text), public.quiz_player(uuid,int), public.quiz_answer(uuid,int,jsonb), public.quiz_master(text,text,jsonb) to anon;
