-- Vragen en opdrachten uitzetten. De quiz slaat ze over, ze geven geen punten en de nummers schuiven op.
-- Een ronde zonder vragen vervalt helemaal. De gelijkspelvraag (99) kan niet uit.
alter table quiz.questions add column active boolean not null default true;

-- Moet de quiz dit scherm overslaan?
create function quiz.skip(p_idx int) returns boolean language sql stable set search_path = '' as $$
  with s as (select x.*, (select max(r.idx) from quiz.steps r where r.kind = 'round' and r.idx <= x.idx) as van from quiz.steps x where x.idx = p_idx),
  a as (select x.idx, x.qid from quiz.steps x join quiz.questions q using (qid) where x.kind = 'q' and x.qid <> 99 and q.active)
  select case
    when s.kind in ('q', 'a') then not (select active from quiz.questions where qid = s.qid)
    when s.kind = 'round' then not exists (select 1 from a where a.idx > s.idx and a.idx < coalesce((select min(r.idx) from quiz.steps r where r.kind = 'round' and r.idx > s.idx), 100000))
    when s.kind = 'wait' then not exists (select 1 from a where a.qid < 99 and a.idx > s.van and a.idx < s.idx)
    -- Komt er na deze ronde niets meer, dan meteen door naar de einduitslag
    when s.kind = 'stand' then not exists (select 1 from a where a.idx > s.van and a.idx < s.idx) or not exists (select 1 from a where a.idx > s.idx)
    else false end from s $$;

-- Nummers van vragen en rondes opnieuw zetten. Wat al in beeld is geweest (t/m p_idx) houdt zijn nummer.
create function quiz.hernummer(p_idx int) returns void language plpgsql set search_path = '' as $$
declare r record; k int; v int; p int; o int; naam text;
begin
  select coalesce(max((pub->>'nr')::int), 0) into k from quiz.steps where kind = 'q' and qid < 99 and idx <= p_idx;
  for r in select s.qid, q.active from quiz.steps s join quiz.questions q using (qid) where s.kind = 'q' and s.qid < 99 and s.idx > p_idx order by s.idx loop
    if r.active then k := k + 1; end if;
    update quiz.steps set pub = case when r.active then pub || jsonb_build_object('nr', k) else pub - 'nr' end where qid = r.qid;
  end loop;
  update quiz.steps set pub = pub || jsonb_build_object('van', k) where qid < 99;
  select coalesce(max((pub->>'n')::int), 0) into k from quiz.steps where kind = 'round' and idx <= p_idx;
  for r in select idx, pub, coalesce(lead(idx) over (order by idx), 100000) as tot from quiz.steps where kind = 'round' order by idx loop
    continue when r.idx <= p_idx;
    naam := regexp_replace(r.pub->>'title', '^Ronde \d+: ', '');
    if quiz.skip(r.idx) then update quiz.steps set pub = (pub - 'n') || jsonb_build_object('title', naam) where idx = r.idx; continue; end if;
    k := k + 1;
    select count(*) filter (where qid < 99), coalesce(sum(q.max) filter (where qid < 99), 0), count(*) filter (where qid > 99) into v, p, o
      from quiz.steps s join quiz.questions q using (qid) where s.kind = 'q' and q.active and qid <> 99 and s.idx > r.idx and s.idx < r.tot;
    update quiz.steps set pub = pub || jsonb_build_object('n', k, 'title', 'Ronde ' || k || ': ' || naam, 'info', case when v = 0 then 'Een opdracht' else
      v || case v when 1 then ' vraag, ' else ' vragen, ' end || p || case p when 1 then ' punt' else ' punten' end || case when o > 0 then ' en een opdracht' else '' end end) where idx = r.idx;
  end loop;
  for r in select s.idx, s.kind, (select x.pub->>'n' from quiz.steps x where x.kind = 'round' and x.idx < s.idx order by x.idx desc limit 1)::int as n from quiz.steps s where s.kind in ('wait', 'stand') and s.idx > p_idx loop
    continue when r.n is null;
    update quiz.steps set pub = pub || case r.kind when 'wait' then jsonb_build_object('n', r.n) else jsonb_build_object('title', 'Tussenstand na ronde ' || r.n || '.') end where idx = r.idx;
  end loop;
end $$;

-- Een vraag die uit staat, geeft nergens punten
CREATE OR REPLACE FUNCTION quiz.results()
 RETURNS TABLE(team_id uuid, qid integer, hits jsonb, cnt integer, auto integer, points integer, manual boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
  from p left join quiz.overrides o on o.team_id = p.team_id and o.qid = p.qid
  where exists (select 1 from quiz.questions z where z.qid = p.qid and z.active) $function$;

CREATE OR REPLACE FUNCTION quiz.round_json(p_team uuid, p_idx integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('qid', q.qid, 'nr', s.pub->'nr', 'type', q.type, 'max', q.max, 'points', r.points, 'cnt', r.cnt,
    'title', case when q.type in ('opdracht', 'raden') then q.pub->>'title' end,
    'leeg', q.type <> 'opdracht' and not exists (select 1 from quiz.answers a, jsonb_array_elements_text(a.value) v where a.team_id = p_team and a.qid = q.qid and v <> '')) order by s.idx), '[]')
  from quiz.steps s join quiz.questions q on q.qid = s.qid join quiz.results() r on r.qid = q.qid and r.team_id = p_team
  where s.kind = 'a' and q.qid <> 99 and s.idx <= p_idx and s.idx > (select max(idx) from quiz.steps where kind = 'round' and idx <= p_idx and not quiz.skip(idx)) $function$;

CREATE OR REPLACE FUNCTION quiz.round_winners(p_idx integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with b as (select idx, (pub->>'n')::int as n from quiz.steps where kind = 'round' and idx <= p_idx and not quiz.skip(idx) order by idx desc limit 1),
  r as (select x.team_id, sum(x.points)::int as punten from quiz.results() x join quiz.steps s on s.qid = x.qid and s.kind = 'a', b
    where x.qid <> 99 and s.idx > b.idx and s.idx <= p_idx group by x.team_id),
  w as (select t.id, t.name, r.punten from r join quiz.teams t on t.id = r.team_id where r.punten > 0 and r.punten = (select max(punten) from r))
  select jsonb_build_object('n', (select n from b), 'punten', max(punten), 'teams', jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name)) from w having count(*) > 0 $function$;

-- Nieuwe actie: active {qids, active}
CREATE OR REPLACE FUNCTION public.quiz_master(p_code text, p_action text DEFAULT 'state'::text, p_arg jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare st quiz.state; s quiz.steps; last int; ni int; ns int; cur int; tie_i int; fin int; b jsonb; aan boolean;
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
        b := quiz.beurt(st.idx, st.sub);
        -- Is de tijd op bij Hard van horen, dan door naar het volgende team
        if b->>'fase' = 'zin' and clock_timestamp() > st.deadline then ns := (b->>'nr')::int * 9; end if;
        if ns < s.subs then ns := ns + 1; elsif st.idx < last then ni := (select min(idx) from quiz.steps where idx > st.idx and not quiz.skip(idx)); ns := 0; end if;
        if ni = tie_i and st.idx < tie_i and not quiz.tied(st.idx) then ni := fin; end if;
      else
        if st.sub > 0 then ns := st.sub - 1; elsif st.idx > 0 then ni := (select max(idx) from quiz.steps where idx < st.idx and not quiz.skip(idx)); ns := quiz.subs(ni); end if;
        if st.idx = fin and ni >= tie_i and not quiz.tied(tie_i - 1) then ni := (select max(idx) from quiz.steps where idx < tie_i and not quiz.skip(idx)); ns := 0; end if;
      end if;
    end if;
  elsif p_action = 'goto' then
    ni := (select min(idx) from quiz.steps where idx >= greatest(0, least(last, (p_arg->>'idx')::int)) and not quiz.skip(idx)); ns := 0;
  elsif p_action = 'points' then
    if p_arg->>'points' is null then
      delete from quiz.overrides where team_id = (p_arg->>'team')::uuid and qid = (p_arg->>'qid')::int;
    else
      insert into quiz.overrides select (p_arg->>'team')::uuid, q.qid, greatest(0, least(q.max, (p_arg->>'points')::int)) from quiz.questions q where q.qid = (p_arg->>'qid')::int
        on conflict (team_id, qid) do update set points = excluded.points;
    end if;
  elsif p_action = 'remove' then
    delete from quiz.teams where id = (p_arg->>'team')::uuid;
  elsif p_action = 'active' then
    -- Vragen of opdrachten aan- of uitzetten. Een vraag die is overgeslagen en al voorbij is, kan niet meer aan: niemand heeft hem gezien.
    aan := (p_arg->>'active')::boolean;
    update quiz.questions q set active = aan where q.qid <> 99 and q.qid in (select jsonb_array_elements_text(p_arg->'qids')::int)
      and not (aan and not q.active and exists (select 1 from quiz.steps x where x.qid = q.qid and x.kind = 'q' and x.idx <= st.idx and x.qid < 99 and x.pub->>'nr' is null));
    perform quiz.hernummer(st.idx);
    -- Staat er nu iets in beeld wat uit is gezet, dan door naar het volgende scherm
    if s.kind <> 'stand' and quiz.skip(st.idx) then
      ni := (select min(idx) from quiz.steps where idx > st.idx and not quiz.skip(idx)); ns := 0;
      if ni = (select min(idx) from quiz.steps where qid = 99) and not quiz.tied(st.idx) then ni := last; end if;
    end if;
  elsif p_action = 'reset' then
    delete from quiz.teams where id is not null; ni := 0; ns := 0; perform quiz.hernummer(0);
  end if;
  if p_action <> 'state' then
    if ni <> st.idx or ns <> st.sub then
      st.deadline := case when exists (select 1 from quiz.steps x join quiz.questions q using (qid) where x.idx = ni and x.kind = 'q' and q.type = 'list') and ns = 1
        then clock_timestamp() + interval '61 seconds'
        when quiz.beurt(ni, ns) ? 'duur' then clock_timestamp() + make_interval(secs => (quiz.beurt(ni, ns)->>'duur')::int + 1)
        when quiz.beurt(ni, ns)->>'fase' = 'zin' then st.deadline
        when p_action = 'next' then st.deadline end;
    end if;
    update quiz.state set idx = ni, sub = ns, deadline = st.deadline, rev = rev + 1 where id = 1 returning * into st;
    select * into s from quiz.steps where idx = st.idx;
    s.subs := quiz.subs(st.idx);
  end if;
  return jsonb_build_object('idx', st.idx, 'sub', st.sub, 'rev', st.rev, 'last', last, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'step', quiz.step_json(st) || jsonb_build_object('subs', s.subs),
    'beurt', case when s.kind = 'q' then quiz.beurt(st.idx, st.sub) end,
    'show', (select ans->'show' from quiz.questions where qid = s.qid),
    'steps', case when p_action = 'state' and coalesce((p_arg->>'full')::boolean, false) then
      (select jsonb_agg(jsonb_build_object('idx', x.idx, 'kind', x.kind, 'qid', x.qid, 'nr', x.pub->'nr', 'title', coalesce(q.pub->>'title', x.pub->>'title'), 'skip', quiz.skip(x.idx), 'active', q.active, 'max', q.max) order by x.idx) from quiz.steps x left join quiz.questions q using (qid)) end,
    'uit', (select coalesce(jsonb_agg(qid order by qid), '[]') from quiz.questions where not active),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'token', t.token, 'online', t.seen_at > now() - interval '20 seconds',
        'value', a.value, 'sub', a.sub, 'hits', r.hits, 'cnt', r.cnt, 'auto', r.auto, 'points', r.points, 'manual', r.manual) order by t.created_at), '[]')
      from quiz.teams t left join quiz.answers a on a.team_id = t.id and a.qid = s.qid
      left join (select * from quiz.results() z where z.qid = s.qid) r on r.team_id = t.id),
    'standings', quiz.standings_json(st.idx));
end $function$;

revoke execute on all functions in schema quiz from public;
