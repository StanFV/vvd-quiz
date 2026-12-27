-- Slotje van de quizmaster: mogen nieuwe teams zich nog aanmelden?
-- Teams die al meedoen merken er niets van. De quizmaster kan zelf altijd een team maken.
alter table quiz.state add column open boolean not null default true;

create or replace function public.quiz_join(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_name,'')), '\s+', ' ', 'g'); t uuid;
begin
  if not (select open from quiz.state for share) then return jsonb_build_object('error', 'Aanmelden is gesloten. Vraag het aan de quizmaster.'); end if;
  if length(n) < 2 or length(n) > 24 then return jsonb_build_object('error', 'Kies een teamnaam van 2 tot 24 tekens.'); end if;
  if (select count(*) from quiz.teams) >= 30 then return jsonb_build_object('error', 'De quiz zit vol.'); end if;
  insert into quiz.teams (name) values (n) on conflict do nothing returning token into t;
  if t is null then return jsonb_build_object('error', 'Deze teamnaam is al bezet. Kies een andere.'); end if;
  return jsonb_build_object('token', t);
end $$;

-- Acties: state, open, assign, team, guest, unguest. Geeft altijd de deelnemers en de stand van het slotje terug.
create or replace function public.quiz_teams(p_code text, p_action text, p_arg jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_arg->>'name','')), '\s+', ' ', 'g'); k int;
begin
  if (select code_hash from quiz.state) is distinct from encode(sha256(convert_to(coalesce(p_code,''), 'UTF8')), 'hex') then
    perform pg_sleep(0.5); return '{"error":"code"}';
  end if;
  if p_action = 'open' then
    update quiz.state set open = coalesce((p_arg->>'open')::boolean, open) where id = 1;
  elsif p_action = 'assign' then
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
  return jsonb_build_object('people', public.quiz_people(), 'open', (select open from quiz.state));
end $$;
