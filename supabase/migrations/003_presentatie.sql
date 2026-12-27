-- Scherm voor de beamer. Openbaar, want het toont alleen wat de quizmaster al laat zien:
-- de huidige vraag, het antwoord pas bij de antwoordstap, en de stand.
create function public.quiz_screen(p_rev int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; q quiz.questions; r jsonb;
begin
  select * into st from quiz.state;
  select * into s from quiz.steps where idx = st.idx;
  r := jsonb_build_object('rev', st.rev, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'teams', (select count(*) from quiz.teams),
    'done', (select count(*) from quiz.answers a where a.qid = s.qid
      and exists (select 1 from jsonb_array_elements_text(a.value) v where v <> '')));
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
revoke execute on function public.quiz_screen(int) from public, anon, authenticated;
grant execute on function public.quiz_screen(int) to anon;
