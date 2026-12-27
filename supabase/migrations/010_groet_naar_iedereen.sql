-- Eén tik op de knop stuurt een emoji naar iedereen: het grote scherm en alle andere teams (naar is dan leeg).
create or replace function quiz.groeten_json(p_naar uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'soort', g.soort, 'team', v.name, 'pid', p.id, 'pname', p.name, 'photo', p.photo) order by g.id), '[]')
  from quiz.groeten g join quiz.teams v on v.id = g.van left join quiz.people p on p.id = g.person
  where (g.naar = p_naar or (g.naar is null and g.van is distinct from p_naar)) and g.created_at > now() - interval '8 seconds' $$;
