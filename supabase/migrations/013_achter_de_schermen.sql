-- Ronde 8: Achter de schermen, met grappen en foto's van de campagne. Komt na Het jaar 2026 en voor de gelijkspelvraag.
-- 'foto' in pub en in ans.show staat groot naast de vraag of het antwoord. De foto bij het antwoord heeft een naam die niet te raden is.
-- Alleen uitvoeren na 012 en als er geen quiz loopt.
do $$ begin
  if exists (select 1 from quiz.state where idx > 0) then raise exception 'Er loopt een quiz. Zet hem eerst terug op aanmelden.'; end if;
end $$;

insert into quiz.questions (qid, type, max, pub, ans) values
(34,'text',1,'{"title": "Wat houdt Werner hier stabiel?", "foto": "campagne-7k2f", "fields": ["Antwoord"]}','{"parts": [{"re": "elektr|electr|stroom|hoogspan|mast|energienet"}], "show": [{"t": "Het elektriciteitsnet", "n": "Stem 18 maard VVD", "foto": "campagne-m9x4"}]}'),
(35,'choice',1,'{"title": "Bonus: dacht Werner echt dat we deze foto gingen posten?", "foto": "campagne-7k2f", "options": ["Ja, echt", "Nee, hij snapte de grap"], "fields": ["Antwoord"]}','{"parts": [{"any": ["Ja, echt"]}], "show": [{"t": "Ja, echt", "n": "Toen hij de bewerkte foto zag, geloofde hij het echt even", "foto": "campagne-m9x4"}]}');

do $$
declare p int; k int := 2;
begin
  select min(idx) into strict p from quiz.steps where qid = 99;
  update quiz.steps set idx = idx + 1000 where idx >= p;
  update quiz.steps set idx = idx - 1000 + 2 * k + 3 where idx >= 1000;
  insert into quiz.steps (idx, kind, theme, pub) values
    (p, 'stand', 'b', '{"title":"Tussenstand na ronde 7."}'),
    (p + 1, 'round', 'b', '{"n":8,"title":"Ronde 8: Achter de schermen.","info":"2 vragen, 2 punten"}'),
    (p + k + 2, 'wait', 'w', '{"n":8,"title":"Tijd is om."}');
  insert into quiz.steps (idx, kind, theme, qid, subs) select p + 2 + qid - 34, 'q', 'b', qid, 0 from quiz.questions where qid between 34 and 33 + k;
  insert into quiz.steps (idx, kind, theme, qid, subs) select p + k + 3 + qid - 34, 'a', 'w', qid, 0 from quiz.questions where qid between 34 and 33 + k;
end $$;

with n as (select qid, row_number() over (order by idx) as nr, count(*) over () as van from quiz.steps where kind = 'q' and qid < 99)
update quiz.steps s set pub = s.pub || jsonb_build_object('nr', n.nr, 'van', n.van) from n where s.qid = n.qid;

update quiz.state set rev = rev + 1;
