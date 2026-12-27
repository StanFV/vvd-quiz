-- Tussenstanden en einduitslag plek voor plek onthullen, en per team een overzicht van de ronde.
-- Hoeveel substappen heeft deze stap? Bij een stand is dat het aantal verschillende plekken in de top 3.
create function quiz.subs(p_idx int) returns int language sql stable set search_path = '' as $$
  select case when s.kind in ('stand', 'final') then (select count(distinct rank)::int from quiz.standings(p_idx) where rank <= 3) else s.subs end
  from quiz.steps s where s.idx = p_idx $$;

-- De stand zoals iedereen hem mag zien. "geheim" is het aantal plekken dat nog komt.
-- Teams op die plekken staan er niet in, zodat niemand vooraf kan spieken.
create function quiz.reveal_json(st quiz.state) returns jsonb language sql stable set search_path = '' as $$
  with s as (select * from quiz.standings(st.idx)),
  g as (select greatest(0, quiz.subs(st.idx) - st.sub) as n),
  h as (select rank from (select distinct rank from s where rank <= 3) x order by rank limit (select n from g))
  select jsonb_build_object('geheim', (select n from g), 'aantal', (select count(*) from s),
    'standings', (select coalesce(jsonb_agg(jsonb_build_object('id', team_id, 'name', name, 'points', points, 'rank', rank, 'dist', dist) order by rank, name), '[]')
      from s where rank not in (select rank from h))) $$;

-- Wat had dit team goed in de ronde die net is nagekeken?
create function quiz.round_json(p_team uuid, p_idx int) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('qid', q.qid, 'type', q.type, 'max', q.max, 'points', r.points, 'cnt', r.cnt,
    'leeg', not exists (select 1 from quiz.answers a, jsonb_array_elements_text(a.value) v where a.team_id = p_team and a.qid = q.qid and v <> '')) order by s.idx), '[]')
  from quiz.steps s join quiz.questions q on q.qid = s.qid join quiz.results() r on r.qid = q.qid and r.team_id = p_team
  where s.kind = 'a' and q.qid <> 99 and s.idx <= p_idx and s.idx > (select max(idx) from quiz.steps where kind = 'round' and idx <= p_idx) $$;

create or replace function public.quiz_player(p_token uuid, p_rev int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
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
    out := out || quiz.reveal_json(st) || jsonb_build_object('me', t.id, 'ronde', quiz.round_json(t.id, st.idx));
  end if;
  return out;
end $$;

create or replace function public.quiz_master(p_code text, p_action text default 'state', p_arg jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; last int; ni int; ns int; cur int; tie_i int; fin int;
begin
  if p_action = 'state' then select * into st from quiz.state; else select * into st from quiz.state for update; end if;
  if st.code_hash is distinct from encode(sha256(convert_to(coalesce(p_code,''), 'UTF8')), 'hex') then
    perform pg_sleep(0.5); return '{"error":"code"}';
  end if;
  select * into s from quiz.steps where idx = st.idx;
  s.subs := quiz.subs(st.idx);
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
        if st.sub > 0 then ns := st.sub - 1; elsif st.idx > 0 then ni := st.idx - 1; ns := quiz.subs(ni); end if;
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
    s.subs := quiz.subs(st.idx);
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

create or replace function public.quiz_screen(p_rev int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; q quiz.questions; r jsonb;
begin
  select * into st from quiz.state;
  select * into s from quiz.steps where idx = st.idx;
  r := jsonb_build_object('rev', st.rev, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'teams', (select count(*) from quiz.teams),
    'done', (select count(*) from quiz.answers a where a.qid = s.qid
      and case when s.kind = 'q' and s.subs = 2 then coalesce(a.value->>st.sub, '') <> ''
        else exists (select 1 from jsonb_array_elements_text(a.value) v where v <> '') end));
  if s.kind = 'lobby' then
    r := r || jsonb_build_object('names', (select coalesce(jsonb_agg(name order by created_at), '[]') from quiz.teams));
  end if;
  if p_rev = st.rev then return r || '{"same":true}'; end if;
  r := r || jsonb_build_object('idx', st.idx, 'sub', st.sub, 'step', quiz.step_json(st));
  if s.kind = 'a' and s.qid <> 99 then
    select * into q from quiz.questions where qid = s.qid;
    if q.type in ('list', 'closest') then
      r := r || jsonb_build_object('winners', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'cnt', x.cnt, 'value', a.value->>0) order by t.name), '[]')
        from quiz.results() x join quiz.teams t on t.id = x.team_id left join quiz.answers a on a.team_id = t.id and a.qid = x.qid
        where x.qid = s.qid and x.points > 0));
    end if;
  end if;
  if s.kind in ('stand', 'final') then r := r || quiz.reveal_json(st); end if;
  return r;
end $$;

revoke execute on all functions in schema quiz from public;
