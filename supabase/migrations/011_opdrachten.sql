-- Vier opdrachten waarbij mensen uit hun stoel komen, elk vlak voor een tussenstand.
-- 'opdracht': de quizmaster geeft de punten. 'raden': één teamgenoot vult in, het team gokt en de app telt.
-- Verschuift de volgorde, dus alleen uitvoeren als er geen quiz loopt.
do $$ begin
  if exists (select 1 from quiz.state where idx > 0) then raise exception 'Er loopt een quiz. Zet hem eerst terug op aanmelden.'; end if;
end $$;

insert into quiz.questions (qid, type, max, pub, ans) values
(101,'opdracht',3,'{"title": "Het schandaal.", "soort": "schandaal", "punten": "1 punt per geraden deel", "regels": ["Eén teamlid is wethouder en gaat met de rug naar het scherm staan.", "De wethouder ontdekt met ja/nee-vragen wat er is gebeurd.", "De zaal antwoordt. Opstaan is ja, blijven zitten is nee.", "Na 90 seconden volgt één zin met een smoes."]}','{"items": [{"wat": "Je viel in slaap", "waar": "Tijdens de raadsvergadering", "detail": "Je riep de naam van je ex"}, {"wat": "Je werd betrapt in je onderbroek", "waar": "In het zwembad", "detail": "Met een opblaasflamingo"}, {"wat": "Je stuurde een foto van je billen", "waar": "Naar de groepsapp van de raad", "detail": "Met een duimpje erbij"}, {"wat": "Je declareerde een weekend weg", "waar": "In de sauna", "detail": "Als werkbezoek"}, {"wat": "Je knipte dronken een lintje door", "waar": "Bij de verkeerde winkel", "detail": "Met een heggenschaar"}, {"wat": "Je zat op de wc", "waar": "Tijdens een onlinevergadering", "detail": "Met je camera aan"}]}'),
(102,'raden',4,'{"title": "Ken je teamgenoot.", "punten": "1 punt per goede gok", "regels": ["Kies één teamgenoot en geef die persoon de telefoon.", "Die beantwoordt stiekem vier vragen. Niet meekijken!", "Daarna gaat die persoon staan, met een pokerface.", "De rest van het team gokt wat er is ingevuld."], "vragen": [{"t": "Naakt zwemmen met de hele fractie?", "o": ["Ik ga voorop", "Na drie biertjes", "Over mijn lijk"]}, {"t": "Wat mag niemand op je telefoon zien?", "o": ["Mijn zoekgeschiedenis", "Mijn bankrekening", "De fractie-app"]}, {"t": "Met wie zit je het liefst vast in de lift?", "o": ["Iemand van GroenLinks-PvdA", "Mijn schoonmoeder", "Een boze inwoner"]}, {"t": "Hoe ontsnap je aan een saai gesprek?", "o": ["Naar de wc", "Doen alsof ik gebeld word", "Gewoon weglopen"]}]}','{"show": []}'),
(103,'opdracht',3,'{"title": "De hoofdelijke stemming.", "soort": "stemming", "punten": "3, 2 en 1 punt voor de beste teams", "regels": ["Iedereen gaat staan en doet de ogen dicht. Overleggen mag niet.", "Je hoort een vraag. Wijs na 3, 2, 1 iemand in de zaal aan.", "Wijst je hele team dezelfde persoon aan? Dan telt de vraag.", "Wie de meeste vingers krijgt, mag zich in één zin verdedigen."]}','{"items": ["zegt “nog eentje dan” en gaat om vier uur naar huis?", "stemt mee zonder de stukken te hebben gelezen?", "appt per ongeluk iets schunnigs in de fractie-app?", "zou voor een gratis bitterbal overstappen naar het CDA?", "wordt als eerste uit een parenclub gezet, wegens te veel praten?", "googelt zichzelf het vaakst?"]}'),
(104,'opdracht',3,'{"title": "Hard van horen.", "soort": "horen", "punten": "3, 2 en 1 punt voor de beste teams", "regels": ["Eén teamlid zet de koptelefoon op, met de rug naar het scherm.", "De rest gaat ervoor staan en roept de zin. Uitbeelden mag ook.", "Goed herhaald? Geef de koptelefoon door aan de volgende.", "Je krijgt 60 seconden voor zoveel mogelijk zinnen."]}','{"items": ["Wie heeft er aan mijn worst gezeten?", "Mijn amendement is te kort.", "Steek hem er maar in, voorzitter.", "Ik heb niets aan onder deze toga.", "De wethouder heeft een natte kelder.", "Mag het licht uit bij de rondvraag?", "Mijn schoonmoeder stemt op Forum.", "Er zit een bitterbal in mijn beha.", "Jouw motie voelt een beetje slap.", "Wie heeft mijn onderbroek geschorst?", "Ik doe het alleen met een meerderheid.", "De burgemeester danst op tafel.", "Trek je broek op, we zijn live.", "Die drempel is mij veel te hoog.", "Ik lust nog wel een kopstoot.", "Zullen we samen de sauna in?", "Er ligt een CDA’er in mijn bed.", "Wat een lekker stuk, zei de griffier.", "Mijn rits klemt al sinds de verkiezingen.", "Niet zo hard, de buren stemmen ook.", "Ik zoek een coalitie voor vannacht.", "Wie heeft er in de stembus geplast?", "Jouw standpunt prikt in mijn rug.", "De griffier heeft een tatoeage op zijn bil.", "Mag ik even aan je hamer zitten?", "Ik kom altijd te vroeg op de vergadering.", "Deze begroting maakt mij opgewonden.", "Er loopt een koe door de raadszaal.", "Hou je vast, ik ga interrumperen.", "Mijn frikandel is openbaar bezit.", "Doe eerst je schoenen uit, minister.", "De notulen ruiken naar bier."]}');

-- Tussenvoegen voor de tussenstand van ronde 2, 3, 4 en 5
do $$
declare x record; p int;
begin
  for x in select * from (values (2, 101, 'o', 0, 0), (3, 102, 'b', 2, 3), (4, 103, 'o', 0, 0), (5, 104, 'o', 0, 0)) v (n, qid, qth, subs, asubs) order by n loop
    select min(s.idx) into strict p from quiz.steps s where s.kind = 'stand' and s.idx > (select idx from quiz.steps where kind = 'round' and (pub->>'n')::int = x.n);
    update quiz.steps set idx = idx + 1000 where idx >= p;
    update quiz.steps set idx = idx - 998 where idx >= 1000;
    insert into quiz.steps (idx, kind, theme, qid, subs) values (p, 'q', x.qth, x.qid, x.subs), (p + 1, 'a', 'w', x.qid, x.asubs);
    update quiz.steps set pub = pub || jsonb_build_object('info', (pub->>'info') || ' en een opdracht') where kind = 'round' and (pub->>'n')::int = x.n;
  end loop;
end $$;

-- Substappen van een opdracht hangen af van het aantal teams: per team eerst klaarstaan, dan spelen
create or replace function quiz.subs(p_idx int) returns int language sql stable set search_path = '' as $$
  select case when s.kind in ('stand', 'final') then (select count(distinct rank)::int from quiz.standings(p_idx) where rank <= 3)
    when s.kind = 'q' and q.type = 'opdracht' then case q.pub->>'soort' when 'stemming' then 2 * jsonb_array_length(q.ans->'items')
      when 'horen' then 9 * (select count(*)::int from quiz.teams) else 2 * (select count(*)::int from quiz.teams) end
    else s.subs end
  from quiz.steps s left join quiz.questions q on q.qid = s.qid where s.idx = p_idx $$;

-- Wat gebeurt er nu in deze opdracht? "tekst" is geheim voor wie moet raden, dus die gaat niet naar de telefoons.
-- "duur" staat er alleen bij als de klok op dat moment begint.
create function quiz.beurt(p_idx int, p_sub int) returns jsonb language plpgsql stable set search_path = '' as $$
declare q quiz.questions; soort text; blok int; k int; r int; n int; tekst jsonb; team text; fase text;
begin
  select x.* into q from quiz.steps s join quiz.questions x on x.qid = s.qid where s.idx = p_idx and s.kind = 'q' and x.type = 'opdracht';
  if q.qid is null then return null; end if;
  if p_sub < 1 then return '{"fase":"uitleg"}'; end if;
  soort := q.pub->>'soort'; blok := case soort when 'horen' then 9 else 2 end;
  k := (p_sub - 1) / blok; r := (p_sub - 1) % blok; n := jsonb_array_length(q.ans->'items');
  if soort <> 'stemming' then select name into team from quiz.teams order by created_at, id offset k limit 1; end if;
  if soort = 'stemming' then fase := case r when 0 then 'vraag' else 'wijs' end; tekst := q.ans->'items'->k;
  elsif r = 0 then fase := 'klaar';
  elsif soort = 'horen' then fase := 'zin'; tekst := q.ans->'items'->((k * 8 + r - 1) % n);
  else fase := 'bezig'; tekst := q.ans->'items'->(k % n); end if;
  return jsonb_build_object('fase', fase, 'nr', k + 1, 'team', team, 'tekst', tekst, 'laatste', (k + 1) * blok >= quiz.subs(p_idx), 'goed', case when fase = 'zin' then r - 1 end)
    || case when fase = 'bezig' then '{"duur":90}' when fase = 'zin' and r = 1 then '{"duur":60}' when fase = 'wijs' then '{"duur":4}' else '{}' end::jsonb;
end $$;

-- Ken je teamgenoot: value heeft acht plekken, eerst vier antwoorden van de teamgenoot en dan vier gokken
create function quiz.raden_klaar(v jsonb, p_sub int) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(coalesce(v->>i, '') <> ''), false) from generate_series(case when p_sub = 1 then 0 else 4 end, case when p_sub = 1 then 3 else 7 end) i $$;
create function quiz.raden_mine(p_team uuid, p_qid int, p_sub int) returns jsonb language sql stable set search_path = '' as $$
  select case p_sub when 3 then value when 1 then '["zelf"]'::jsonb || jsonb_path_query_array(value, '$[0 to 3]') when 2 then '["gok"]'::jsonb || jsonb_path_query_array(value, '$[4 to 7]') end
  from quiz.answers where team_id = p_team and qid = p_qid $$;

create or replace function quiz.round_json(p_team uuid, p_idx int) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('qid', q.qid, 'type', q.type, 'max', q.max, 'points', r.points, 'cnt', r.cnt,
    'title', case when q.type in ('opdracht', 'raden') then q.pub->>'title' end,
    'leeg', q.type <> 'opdracht' and not exists (select 1 from quiz.answers a, jsonb_array_elements_text(a.value) v where a.team_id = p_team and a.qid = q.qid and v <> '')) order by s.idx), '[]')
  from quiz.steps s join quiz.questions q on q.qid = s.qid join quiz.results() r on r.qid = q.qid and r.team_id = p_team
  where s.kind = 'a' and q.qid <> 99 and s.idx <= p_idx and s.idx > (select max(idx) from quiz.steps where kind = 'round' and idx <= p_idx) $$;

create or replace function public.quiz_answer(p_token uuid, p_qid int, p_value jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare tid uuid; st quiz.state; q quiz.questions; s quiz.steps; o quiz.answers; v jsonb; n int; ok boolean;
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
  if q.type = 'opdracht' then return '{"error":"gesloten"}'; end if;
  if q.type = 'raden' then
    -- Eerst vult één teamgenoot in (zelf), daarna gokt het team (gok). Een te laat verstuurd antwoord telt nooit voor de andere helft.
    if jsonb_array_length(p_value) <> 5 then return '{"error":"ongeldig"}'; end if;
    if s.idx <> st.idx or p_value->>0 is distinct from (case st.sub when 1 then 'zelf' when 2 then 'gok' end) then return '{"error":"gesloten"}'; end if;
    select * into o from quiz.answers where team_id = tid and qid = p_qid for update;
    n := case st.sub when 1 then 0 else 4 end;
    v := (select jsonb_agg(coalesce(case when i between n and n + 3 then p_value->>(i - n + 1) else o.value->>i end, '') order by i) from generate_series(0, 7) i);
    insert into quiz.answers (team_id, qid, value, hits) values (tid, p_qid, v, (select jsonb_agg(v->>i <> '' and v->>i = v->>(i + 4) order by i) from generate_series(0, 3) i))
      on conflict (team_id, qid) do update set value = excluded.value, hits = excluded.hits, updated_at = now();
  elsif q.type = 'hint' then
    if quiz.norm(p_value->>0) = '' then return '{"error":"ongeldig"}'; end if;
    -- Eén gok per hint. De eerste hint met een goede gok (sub) bepaalt de punten.
    n := case when s.idx = st.idx then st.sub else s.subs end;
    select * into o from quiz.answers where team_id = tid and qid = p_qid for update;
    if coalesce(o.value->>n, '') <> '' then return '{"error":"al_geraden"}'; end if;
    v := (select jsonb_agg(case when i = n then p_value->>0 else coalesce(o.value->>i, '') end order by i) from generate_series(0, n) i);
    ok := (quiz.hits(jsonb_build_array(p_value->>0), q.ans)->>0)::boolean;
    insert into quiz.answers (team_id, qid, value, hits, sub) values (tid, p_qid, v, jsonb_build_array(ok), n)
      on conflict (team_id, qid) do update set value = excluded.value, updated_at = now(),
        hits = case when quiz.answers.hits = '[true]' then quiz.answers.hits else excluded.hits end,
        sub = case when quiz.answers.hits = '[true]' then quiz.answers.sub else excluded.sub end;
  else
    insert into quiz.answers (team_id, qid, value, hits) values (tid, p_qid, p_value, quiz.hits(p_value, q.ans))
      on conflict (team_id, qid) do update set value = excluded.value, hits = excluded.hits, updated_at = now();
  end if;
  return '{"ok":true}';
end $$;

create or replace function public.quiz_player(p_token uuid, p_rev int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t quiz.teams; st quiz.state; s quiz.steps; out jsonb; r record;
begin
  select * into t from quiz.teams where token = p_token;
  if t.id is null then return jsonb_build_object('error', 'no_team'); end if;
  if t.seen_at < now() - interval '8 seconds' then update quiz.teams set seen_at = now() where id = t.id; end if;
  select * into st from quiz.state;
  -- Teams en groeten gaan altijd mee, want die veranderen zonder dat de quizmaster iets doet
  out := jsonb_build_object('rev', st.rev, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by created_at), '[]') from quiz.teams where id <> t.id),
    'groeten', quiz.groeten_json(t.id));
  if p_rev = st.rev then return out || '{"same":true}'; end if;
  select * into s from quiz.steps where idx = st.idx;
  out := out || jsonb_build_object('idx', st.idx, 'sub', st.sub, 'team', t.name, 'step', quiz.step_json(st));
  if s.qid is not null then
    out := out || jsonb_build_object('mine', (select value from quiz.answers where team_id = t.id and qid = s.qid),
      'locked', quiz.revealed(s.qid, st.idx));
    out := out || case (select type from quiz.questions where qid = s.qid)
      -- Tijdens het gokken krijgt de telefoon de antwoorden van de teamgenoot niet terug
      when 'raden' then jsonb_build_object('mine', quiz.raden_mine(t.id, s.qid, case when s.kind = 'a' then 3 else st.sub end))
      -- Zonder tekst: wie moet raden, mag niet op een telefoon kunnen spieken
      when 'opdracht' then jsonb_build_object('beurt', quiz.beurt(st.idx, st.sub) - 'tekst')
      else '{}' end;
    if s.kind = 'a' then
      select * into r from quiz.results() x where x.team_id = t.id and x.qid = s.qid;
      out := out || jsonb_build_object('hits', r.hits, 'cnt', r.cnt, 'points', r.points);
    end if;
  end if;
  if s.kind in ('stand', 'final') then
    out := out || quiz.reveal_json(st) || jsonb_build_object('me', t.id, 'ronde', quiz.round_json(t.id, st.idx));
    -- Tussendoor ziet een team alleen zijn eigen plek. De hele stand komt pas bij de einduitslag
    if s.kind = 'stand' then
      out := out || jsonb_build_object('standings', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(out->'standings') x where x->>'id' = t.id::text));
    end if;
    if (out->>'geheim')::int = 0 then out := out || jsonb_build_object('rondewinst', quiz.round_winners(st.idx)); end if;
  elsif s.kind = 'round' then
    out := out || jsonb_build_object('rondewinst', quiz.round_winners(st.idx - 1));
  end if;
  return out;
end $$;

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
    'teams', (select count(*) from quiz.teams), 'groeten', quiz.groeten_json(null),
    'done', (select count(*) from quiz.answers a where a.qid = s.qid
      and case when (select type from quiz.questions where qid = s.qid) = 'raden' then st.sub > 0 and quiz.raden_klaar(a.value, st.sub)
        when s.kind = 'q' and s.subs = 2 then coalesce(a.value->>st.sub, '') <> ''
        else exists (select 1 from jsonb_array_elements_text(a.value) v where v <> '') end));
  if s.kind = 'lobby' then
    r := r || jsonb_build_object('names', (select coalesce(jsonb_agg(name order by created_at), '[]') from quiz.teams));
  end if;
  if p_rev = st.rev then return r || '{"same":true}'; end if;
  r := r || jsonb_build_object('idx', st.idx, 'sub', st.sub, 'step', quiz.step_json(st));
  if s.kind = 'q' then r := r || jsonb_build_object('beurt', quiz.beurt(st.idx, st.sub)); end if;
  if s.kind = 'a' and s.qid <> 99 then
    select * into q from quiz.questions where qid = s.qid;
    if q.type = 'opdracht' then
      r := r || jsonb_build_object('winners', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'points', x.points) order by x.points desc, t.name), '[]')
        from quiz.results() x join quiz.teams t on t.id = x.team_id where x.qid = s.qid and x.points > 0));
    elsif q.type = 'raden' then
      -- Alleen de vraag die nu op het scherm staat
      r := r || jsonb_build_object('gokken', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'zelf', a.value->>st.sub, 'gok', a.value->>(st.sub + 4)) order by t.created_at), '[]')
        from quiz.teams t left join quiz.answers a on a.team_id = t.id and a.qid = s.qid));
    end if;
    if q.type in ('list', 'closest') then
      r := r || jsonb_build_object('winners', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'cnt', x.cnt, 'value', a.value->>0) order by t.name), '[]')
        from quiz.results() x join quiz.teams t on t.id = x.team_id left join quiz.answers a on a.team_id = t.id and a.qid = x.qid
        where x.qid = s.qid and x.points > 0));
    end if;
  end if;
  if s.kind in ('stand', 'final') then
    r := r || quiz.reveal_json(st);
    if (r->>'geheim')::int = 0 then r := r || jsonb_build_object('rondewinst', quiz.round_winners(st.idx)); end if;
  end if;
  return r;
end $$;

update quiz.state set rev = rev + 1;
revoke execute on all functions in schema quiz from public;
