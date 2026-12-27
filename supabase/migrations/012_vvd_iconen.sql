-- Ronde 5: VVD-iconen, met videofragmenten bij de antwoorden. Muziek en Het jaar 2026 schuiven een ronde op.
-- 'citaat' en 'wie' staan groot bij de vraag. 'v' in ans.show is het fragment op YouTube, dat pas bij het antwoord meegaat.
-- Vraagnummers komen voortaan uit steps.pub ('nr' en 'van'), want de volgorde is niet meer gelijk aan qid.
-- Alleen uitvoeren na 011 en als er geen quiz loopt.
do $$ begin
  if exists (select 1 from quiz.state where idx > 0) then raise exception 'Er loopt een quiz. Zet hem eerst terug op aanmelden.'; end if;
end $$;

insert into quiz.questions (qid, type, max, pub, ans) values
(24,'hint',3,'{"title": "Welke VVD’er ben ik?", "hints": ["Ik ben een echte zuurpruim, vooral als ik verlies.", "In 2006 verloor ik van Mark Rutte, maar ik kreeg daarna wel meer stemmen.", "Ik begon de partij Trots op Nederland."]}','{"parts": [{"re": "verdonk"}], "show": [{"t": "Rita Verdonk", "n": "620.555 stemmen, Rutte kreeg er 553.200", "v": "9hRW49xpDSc"}]}'),
(25,'choice',1,'{"title": "Welk woord ontbreekt?", "citaat": "U bent zelf maar 0,00006 procent van de bevolking, maar daar trekt uw … zich ook niks van aan.", "wie": "Klaas Dijkhoff tegen Thierry Baudet", "options": ["ego", "piano", "kapper"], "fields": ["Woord"]}','{"parts": [{"any": ["ego"]}], "show": [{"t": "ego", "n": "Uit het RTL-debat van 2019", "v": "QBK3GNlhw78"}]}'),
(26,'choice',1,'{"title": "Met welke club vergeleek Klaas Dijkhoff VVD’ers met topbanen?", "options": ["Ajax", "PSV", "Feyenoord"]}','{"parts": [{"any": ["PSV"]}], "show": [{"t": "PSV", "n": "Tegen Baudet: “Mensen die bij PSV in het eerste komen, komen ook niet van het hockeyveld afrennen.”", "v": "c6Fq8vYGes8"}]}'),
(27,'text',1,'{"title": "Wat riep Mark Rutte terug?", "citaat": "Doe eens normaal, man!", "wie": "Geert Wilders in 2011", "fields": ["Antwoord van Rutte"]}','{"parts": [{"re": "zelf.*normaal|normaal.*zelf"}], "show": [{"t": "“Doe zelf normaal!”", "n": "", "v": "71p_vU90__k"}]}'),
(28,'text',1,'{"title": "Over wie zei Mark Rutte dit?", "citaat": "Eigenlijk een beetje een vrouw die helemaal niet bemind wil worden.", "wie": "Mark Rutte in een debat", "fields": ["Naam"]}','{"parts": [{"re": "wilders|^geert$"}], "show": [{"t": "Geert Wilders", "n": "Wilders zei terug dat niemand weet of Rutte ooit een vrouw heeft gehad. Rutte gaf hem gelijk.", "v": "n3U2_LRzcGI"}]}'),
(29,'text',1,'{"title": "Naar wie wees Hans Wiegel?", "citaat": "Sinterklaas bestaat, daar zit hij!", "wie": "Hans Wiegel in een debat", "fields": ["Naam"]}','{"parts": [{"re": "uyl|uijl|^denuil$|^joop$"}], "show": [{"t": "Joop den Uyl", "n": "", "v": "SFN3tD8d5Ro"}]}'),
(30,'text',1,'{"title": "Bij wie was Halbe Zijlstra zogenaamd op bezoek geweest?", "emoji": "🏡🪆🤥", "fields": ["Naam"]}','{"parts": [{"re": "poetin|putin|poetim"}], "show": [{"t": "Vladimir Poetin", "n": "In zijn buitenhuis. In 2018 gaf Zijlstra toe dat het gelogen was.", "v": "9mzsSnZwK6Y"}]}'),
(31,'choice',1,'{"title": "Mark Rutte pakte in 2018 zelf de dweil. Wat had hij geknoeid?", "options": ["Rode wijn", "Appelsap", "Koffie"]}','{"parts": [{"any": ["Koffie"]}], "show": [{"t": "Koffie", "n": "De schoonmakers juichten", "v": "3Z1Oes6jl4g"}]}'),
(32,'choice',1,'{"title": "Wat voor eten had het favoriete restaurant van Mark Rutte?", "options": ["Indonesisch", "Italiaans", "Frans"]}','{"parts": [{"any": ["Indonesisch"]}], "show": [{"t": "Indonesisch", "n": "Soeboer in Den Haag. Hij was dol op de balletjes"}]}'),
(33,'choice',1,'{"title": "Wat at Mark Rutte vaak op de fiets naar zijn werk?", "options": ["Appelgebak", "Een appel", "Een frikandel"]}','{"parts": [{"any": ["Een appel"]}], "show": [{"t": "Een appel", "n": "Dus geen appelgebak", "v": "-u6lD2JzWY8"}]}');

do $$
declare p int; k int := 10;
begin
  select idx into strict p from quiz.steps where kind = 'round' and (pub->>'n')::int = 5;
  update quiz.steps set idx = idx + 1000 where idx >= p;
  update quiz.steps set idx = idx - 1000 + 2 * k + 3 where idx >= 1000;
  update quiz.steps set pub = pub || jsonb_build_object('n', (pub->>'n')::int + 1) where idx > p and kind in ('round', 'wait');
  update quiz.steps set pub = pub || jsonb_build_object('title', regexp_replace(pub->>'title', '^Ronde \d+', 'Ronde ' || (pub->>'n'))) where idx > p and kind = 'round';
  update quiz.steps set pub = pub || '{"title":"Tussenstand na ronde 6."}' where idx > p and kind = 'stand';
  insert into quiz.steps (idx, kind, theme, pub) values
    (p, 'round', 'w', '{"n":5,"title":"Ronde 5: VVD-iconen.","info":"10 vragen, 12 punten"}'),
    (p + k + 1, 'wait', 'o', '{"n":5,"title":"Tijd is om."}'),
    (p + 2 * k + 2, 'stand', 'b', '{"title":"Tussenstand na ronde 5."}');
  insert into quiz.steps (idx, kind, theme, qid, subs)
    select p + 1 + qid - 24, 'q', 'w', qid, case type when 'hint' then 2 else 0 end from quiz.questions where qid between 24 and 23 + k;
  -- Een antwoord met een fragment heeft een extra klik om het af te spelen
  insert into quiz.steps (idx, kind, theme, qid, subs)
    select p + k + 2 + qid - 24, 'a', 'o', qid, case when ans->'show'->0 ? 'v' then 1 else 0 end from quiz.questions where qid between 24 and 23 + k;
end $$;

-- Vraagnummers op volgorde. Opdrachten en de gelijkspelvraag tellen niet mee
with n as (select qid, row_number() over (order by idx) as nr, count(*) over () as van from quiz.steps where kind = 'q' and qid < 99)
update quiz.steps s set pub = s.pub || jsonb_build_object('nr', n.nr, 'van', n.van) from n where s.qid = n.qid;

create or replace function quiz.round_json(p_team uuid, p_idx int) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('qid', q.qid, 'nr', s.pub->'nr', 'type', q.type, 'max', q.max, 'points', r.points, 'cnt', r.cnt,
    'title', case when q.type in ('opdracht', 'raden') then q.pub->>'title' end,
    'leeg', q.type <> 'opdracht' and not exists (select 1 from quiz.answers a, jsonb_array_elements_text(a.value) v where a.team_id = p_team and a.qid = q.qid and v <> '')) order by s.idx), '[]')
  from quiz.steps s join quiz.questions q on q.qid = s.qid join quiz.results() r on r.qid = q.qid and r.team_id = p_team
  where s.kind = 'a' and q.qid <> 99 and s.idx <= p_idx and s.idx > (select max(idx) from quiz.steps where kind = 'round' and idx <= p_idx) $$;

create or replace function public.quiz_master(p_code text, p_action text default 'state', p_arg jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; last int; ni int; ns int; cur int; tie_i int; fin int; b jsonb;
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
        if ns < s.subs then ns := ns + 1; elsif st.idx < last then ni := st.idx + 1; ns := 0; end if;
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
      (select jsonb_agg(jsonb_build_object('idx', x.idx, 'kind', x.kind, 'qid', x.qid, 'nr', x.pub->'nr', 'title', coalesce(q.pub->>'title', x.pub->>'title')) order by x.idx) from quiz.steps x left join quiz.questions q using (qid)) end,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'token', t.token, 'online', t.seen_at > now() - interval '20 seconds',
        'value', a.value, 'sub', a.sub, 'hits', r.hits, 'cnt', r.cnt, 'auto', r.auto, 'points', r.points, 'manual', r.manual) order by t.created_at), '[]')
      from quiz.teams t left join quiz.answers a on a.team_id = t.id and a.qid = s.qid
      left join (select * from quiz.results() z where z.qid = s.qid) r on r.team_id = t.id),
    'standings', quiz.standings_json(st.idx));
end $$;

update quiz.state set rev = rev + 1;
revoke execute on all functions in schema quiz from public;
