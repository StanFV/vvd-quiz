-- Vraag 3: teams mogen bij elke hint één keer raden.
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
  if q.type = 'hint' then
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

-- Het grote scherm telt bij vraag 3 de teams die bij deze hint geraden hebben.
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
  if s.kind in ('stand', 'final') then r := r || jsonb_build_object('standings', quiz.standings_json(st.idx)); end if;
  return r;
end $$;
