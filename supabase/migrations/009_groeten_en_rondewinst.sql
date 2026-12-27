-- Teams sturen elkaar en het grote scherm een emoji met hun eigen gezicht, zien wie een ronde won en zien tussendoor geen punten van een ander team.
create table quiz.groeten (
  id bigint generated always as identity primary key,
  van uuid not null references quiz.teams on delete cascade, naar uuid references quiz.teams on delete cascade,
  person text references quiz.people on delete cascade, soort text not null, created_at timestamptz not null default now());
-- naar is leeg voor het grote scherm
create index groeten_naar on quiz.groeten (naar, created_at);
create index groeten_van on quiz.groeten (van, created_at);
create index groeten_person on quiz.groeten (person);
alter table quiz.groeten enable row level security;

-- Wie haalde de meeste punten in de ronde waar deze stap bij hoort? Leeg als niemand punten had.
-- Alleen aanroepen als de stand van die ronde helemaal is onthuld.
create function quiz.round_winners(p_idx int) returns jsonb language sql stable set search_path = '' as $$
  with b as (select idx, (pub->>'n')::int as n from quiz.steps where kind = 'round' and idx <= p_idx order by idx desc limit 1),
  r as (select x.team_id, sum(x.points)::int as punten from quiz.results() x join quiz.steps s on s.qid = x.qid and s.kind = 'a', b
    where x.qid <> 99 and s.idx > b.idx and s.idx <= p_idx group by x.team_id),
  w as (select t.id, t.name, r.punten from r join quiz.teams t on t.id = r.team_id where r.punten > 0 and r.punten = (select max(punten) from r))
  select jsonb_build_object('n', (select n from b), 'punten', max(punten), 'teams', jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name)) from w having count(*) > 0 $$;

-- De groeten van de laatste tellen voor dit team, of voor het grote scherm als p_naar leeg is
create function quiz.groeten_json(p_naar uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'soort', g.soort, 'team', v.name, 'pid', p.id, 'pname', p.name, 'photo', p.photo) order by g.id), '[]')
  from quiz.groeten g join quiz.teams v on v.id = g.van left join quiz.people p on p.id = g.person
  where g.naar is not distinct from p_naar and g.created_at > now() - interval '8 seconds' $$;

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

create or replace function public.quiz_screen(p_rev int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare st quiz.state; s quiz.steps; q quiz.questions; r jsonb;
begin
  select * into st from quiz.state;
  select * into s from quiz.steps where idx = st.idx;
  r := jsonb_build_object('rev', st.rev, 'left', extract(epoch from st.deadline - clock_timestamp()),
    'teams', (select count(*) from quiz.teams), 'groeten', quiz.groeten_json(null),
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
  if s.kind in ('stand', 'final') then
    r := r || quiz.reveal_json(st);
    if (r->>'geheim')::int = 0 then r := r || jsonb_build_object('rondewinst', quiz.round_winners(st.idx)); end if;
  end if;
  return r;
end $$;

-- Stuur een emoji van je eigen team naar een ander team, of naar het grote scherm als p_team leeg is. Dat ziet het bij de eerstvolgende keer ophalen.
create function public.quiz_greet(p_token uuid, p_team uuid, p_person text, p_soort text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare tid uuid; wie text;
begin
  select id into tid from quiz.teams where token = p_token for update;
  if tid is null then return '{"error":"no_team"}'; end if;
  if p_soort is null or p_soort not in ('hallo', 'hoera', 'proost', 'haha', 'snik', 'kom', 'liefs', 'cool', 'gaap') then return jsonb_build_object('error', 'Deze emoji bestaat niet.'); end if;
  if p_team is not null and (p_team = tid or not exists (select 1 from quiz.teams where id = p_team)) then return jsonb_build_object('error', 'Dit team doet niet mee.'); end if;
  -- Niet tijdens de vraag met de klok: dan typt iedereen zo snel mogelijk
  if exists (select 1 from quiz.state st join quiz.steps s on s.idx = st.idx join quiz.questions q on q.qid = s.qid where s.kind = 'q' and q.type = 'list' and st.sub = 1) then
    return jsonb_build_object('error', 'De klok loopt. Stuur straks een emoji.');
  end if;
  if exists (select 1 from quiz.groeten where van = tid and created_at > now() - interval '2 seconds') then return jsonb_build_object('error', 'Rustig aan. Wacht een paar tellen.'); end if;
  -- Alleen iemand uit het eigen team. Zonder leden stuurt het team zelf
  select id into wie from quiz.people where team_id = tid order by (id = p_person) desc nulls last, sort limit 1;
  delete from quiz.groeten where created_at < now() - interval '1 minute';
  insert into quiz.groeten (van, naar, person, soort) values (tid, p_team, wie, p_soort);
  return '{"ok":true}';
end $$;

revoke execute on function quiz.round_winners(int), quiz.groeten_json(uuid) from public;
revoke execute on function public.quiz_greet(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.quiz_greet(uuid, uuid, text, text) to anon;
