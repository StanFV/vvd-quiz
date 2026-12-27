-- Deelnemers en teamindeling. Iemand zit in hooguit één team.
-- Oude schermen blijven werken: quiz_join mag nog steeds alleen een teamnaam krijgen.
create table quiz.people (
  id text primary key, name text not null, photo boolean not null default false, sort serial,
  team_id uuid references quiz.teams on delete set null);
create index people_team on quiz.people (team_id);
create unique index people_name_key on quiz.people (lower(name));
alter table quiz.people enable row level security;

-- photo = er staat een uitgeknipt hoofd in public/img/hoofd/<id>.webp
insert into quiz.people (id, name, photo) values
  ('berrie', 'Berrie Lammers', true),
  ('erik', 'Erik Back', true),
  ('hannibal', 'Hannibal Guichelaar', true),
  ('michel', 'Michel Assen', true),
  ('ruben', 'Ruben van de Beld', true),
  ('werner', 'Werner ten Kate', true),
  ('bert', 'Bert Gelling', true),
  ('stan', 'Stan Hudepohl', true),
  ('rien', 'Rien Veldsink', true),
  ('martijn', 'Martijn Timmermans', true),
  ('jeanet', 'Jeanet Meijerink-Heuver', true),
  ('gea', 'Gea van Dijk', true),
  ('arnoud', 'Arnoud Zwager', true);

-- Zet precies deze mensen in het team. Geeft een foutmelding terug als iemand al bij een ander team zit.
create function quiz.set_members(p_team uuid, p_people text[]) returns text language plpgsql set search_path = '' as $$
declare bezet text;
begin
  perform 1 from quiz.people order by id for update;
  select string_agg(split_part(name, ' ', 1), ', ' order by sort) into bezet from quiz.people where id = any(p_people) and team_id is not null and team_id <> p_team;
  if bezet is not null then return 'Al in een ander team: ' || bezet || '.'; end if;
  update quiz.people set team_id = null where team_id = p_team and not id = any(p_people);
  update quiz.people set team_id = p_team where id = any(p_people);
  return null;
end $$;

-- Openbaar: wie doet er mee en in welk team. Geeft geen tokens en geen antwoorden.
create function public.quiz_people() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'photo', p.photo, 'team', t.id, 'tname', t.name) order by p.sort), '[]')
  from quiz.people p left join quiz.teams t on t.id = p.team_id $$;

drop function public.quiz_join(text);
create function public.quiz_join(p_name text, p_people text[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_name,'')), '\s+', ' ', 'g'); t quiz.teams; fout text;
begin
  if length(n) < 2 or length(n) > 24 then return jsonb_build_object('error', 'Kies een teamnaam van 2 tot 24 tekens.'); end if;
  if (select count(*) from quiz.teams) >= 30 then return jsonb_build_object('error', 'De quiz zit vol.'); end if;
  insert into quiz.teams (name) values (n) on conflict do nothing returning * into t;
  if t.id is null then return jsonb_build_object('error', 'Deze teamnaam is al bezet. Kies een andere.'); end if;
  fout := quiz.set_members(t.id, coalesce(p_people, '{}'));
  if fout is not null then delete from quiz.teams where id = t.id; return jsonb_build_object('error', fout); end if;
  return jsonb_build_object('token', t.token);
end $$;

-- Een team past zijn eigen leden aan. Kan alleen zolang de quiz nog niet is begonnen.
create function public.quiz_members(p_token uuid, p_people text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare tid uuid; fout text;
begin
  select id into tid from quiz.teams where token = p_token;
  if tid is null then return '{"error":"no_team"}'; end if;
  if (select idx from quiz.state) > 0 then return jsonb_build_object('error', 'De quiz is al begonnen. Vraag het aan de quizmaster.'); end if;
  fout := quiz.set_members(tid, coalesce(p_people, '{}'));
  return case when fout is null then '{"ok":true}' else jsonb_build_object('error', fout) end;
end $$;

-- De quizmaster stelt de teams samen. Acties: assign, team, guest, unguest.
create function public.quiz_teams(p_code text, p_action text, p_arg jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_arg->>'name','')), '\s+', ' ', 'g'); k int;
begin
  if (select code_hash from quiz.state) is distinct from encode(sha256(convert_to(coalesce(p_code,''), 'UTF8')), 'hex') then
    perform pg_sleep(0.5); return '{"error":"code"}';
  end if;
  if p_action = 'assign' then
    update quiz.people set team_id = (select id from quiz.teams where id = nullif(p_arg->>'team','')::uuid) where id = p_arg->>'person';
  elsif p_action = 'team' then
    if length(n) < 2 or length(n) > 24 then return jsonb_build_object('error', 'Kies een teamnaam van 2 tot 24 tekens.'); end if;
    if (select count(*) from quiz.teams) >= 30 then return jsonb_build_object('error', 'De quiz zit vol.'); end if;
    insert into quiz.teams (name, seen_at) values (n, now() - interval '1 hour') on conflict do nothing;
    get diagnostics k = row_count;
    if k = 0 then return jsonb_build_object('error', 'Deze teamnaam is al bezet. Kies een andere.'); end if;
  elsif p_action = 'guest' then
    if length(n) < 2 or length(n) > 40 then return jsonb_build_object('error', 'Kies een naam van 2 tot 40 tekens.'); end if;
    if (select count(*) from quiz.people) >= 60 then return jsonb_build_object('error', 'De lijst zit vol.'); end if;
    insert into quiz.people (id, name) values ('gast-' || gen_random_uuid(), n) on conflict do nothing;
    get diagnostics k = row_count;
    if k = 0 then return jsonb_build_object('error', 'Deze naam staat al in de lijst.'); end if;
  elsif p_action = 'unguest' then
    delete from quiz.people where id = p_arg->>'person' and id like 'gast-%';
  end if;
  return jsonb_build_object('people', public.quiz_people());
end $$;

revoke execute on all functions in schema quiz from public;
revoke execute on function public.quiz_people(), public.quiz_join(text,text[]), public.quiz_members(uuid,text[]), public.quiz_teams(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.quiz_people(), public.quiz_join(text,text[]), public.quiz_members(uuid,text[]), public.quiz_teams(text,text,jsonb) to anon;
