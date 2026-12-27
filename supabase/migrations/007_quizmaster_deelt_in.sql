-- Alleen de quizmaster deelt de deelnemers in, met quiz_teams. Teams melden zich aan met een naam.
drop function public.quiz_members(uuid, text[]);
drop function public.quiz_join(text, text[]);
drop function quiz.set_members(uuid, text[]);

create function public.quiz_join(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(btrim(coalesce(p_name,'')), '\s+', ' ', 'g'); t uuid;
begin
  if length(n) < 2 or length(n) > 24 then return jsonb_build_object('error', 'Kies een teamnaam van 2 tot 24 tekens.'); end if;
  if (select count(*) from quiz.teams) >= 30 then return jsonb_build_object('error', 'De quiz zit vol.'); end if;
  insert into quiz.teams (name) values (n) on conflict do nothing returning token into t;
  if t is null then return jsonb_build_object('error', 'Deze teamnaam is al bezet. Kies een andere.'); end if;
  return jsonb_build_object('token', t);
end $$;
revoke execute on function public.quiz_join(text) from public, anon, authenticated;
grant execute on function public.quiz_join(text) to anon;
