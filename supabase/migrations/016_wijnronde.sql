-- De wijnproeverij, halverwege de quiz: na Ken je eigen programma en voor VVD-iconen.
-- Kan ook als de quiz al loopt, zolang die nog niet bij VVD-iconen is. Alleen schermen die nog komen, schuiven op.
-- Daarna het quizmasterportaal verversen, want dat bewaart de lijst met schermen.
do $$
declare p int; k int := 4; st quiz.state;
begin
  select * into st from quiz.state for update; st.idx := coalesce(st.idx, 0);
  select max(r.idx) into strict p from quiz.steps r where r.kind = 'round' and r.idx < (select idx from quiz.steps where kind = 'q' and qid = 24);
  if st.idx >= p then raise exception 'De quiz is al voorbij de plek van de wijnronde.'; end if;
  insert into quiz.questions (qid, type, max, pub, ans) values
(36,'choice',1,'{"title": "Wat eet je volgens het boekje bij de Farina Pinot Grigio?", "foto": "wijn-farina", "options": ["Meloen met parmaham", "Toast met gerookte zalm", "Een frikandel uit de muur"], "fields": ["Antwoord"]}','{"parts": [{"any": ["Meloen met parmaham"]}], "show": [{"t": "Meloen met parmaham", "n": "Met die frikandel mag je het natuurlijk altijd proberen", "foto": "wijn-farina"}]}'),
(37,'closest',1,'{"title": "In welk jaar bracht Kendall-Jackson zijn eerste wijn uit?", "foto": "wijn-kendall", "fields": ["Jaartal"], "numeric": true}','{"parts": [], "show": [{"t": "1982", "n": "Ook een topjaar voor de VVD: we gingen regeren met Lubbers", "foto": "wijn-kendall"}], "number": 1982}'),
(38,'tf',3,'{"title": "Ramón Bilbao Crianza: waar of niet waar?", "fields": ["Dit wijnhuis staat in Bilbao.", "Een Crianza ligt minstens een jaar op eikenhout.", "Het boekje raadt er chorizo bij aan."], "options": ["Waar", "Niet waar"]}','{"parts": [{"any": ["Niet waar"]}, {"any": ["Waar"]}, {"any": ["Waar"]}], "show": [{"l": "A", "t": "Niet waar", "n": "Het staat in Haro, in de Rioja"}, {"l": "B", "t": "Waar", "n": "Daarna rijpt hij verder op fles"}, {"l": "C", "t": "Waar", "n": "Met Manchego en serranoham"}]}'),
(39,'text',1,'{"title": "Deze Salentein komt uit Argentinië. Maar uit welk land komt de malbecdruif oorspronkelijk?", "foto": "wijn-salentein", "fields": ["Land"]}','{"parts": [{"re": "frankrijk|france", "any": ["Frankrijk"]}], "show": [{"t": "Frankrijk", "n": "Een geslaagd geval van migratie", "foto": "wijn-salentein"}]}');
  update quiz.steps set idx = idx + 1000 where idx >= p;
  update quiz.steps set idx = idx - 1000 + 2 * k + 3 where idx >= 1000;
  insert into quiz.steps (idx, kind, theme, pub) values
    (p, 'round', 'b', '{"n":0,"title":"Ronde 0: De wijnproeverij.","info":""}'),
    (p + k + 1, 'wait', 'w', '{"n":0,"title":"Tijd is om."}'),
    (p + 2 * k + 2, 'stand', 'b', '{"title":"Tussenstand."}');
  insert into quiz.steps (idx, kind, theme, qid, subs) select p + 1 + qid - 36, 'q', 'b', qid, 0 from quiz.questions where qid between 36 and 35 + k;
  insert into quiz.steps (idx, kind, theme, qid, subs) select p + k + 2 + qid - 36, 'a', 'w', qid, 0 from quiz.questions where qid between 36 and 35 + k;
  -- Zet nummers, titels en aantallen goed. Wat al in beeld is geweest, houdt zijn nummer
  perform quiz.hernummer(st.idx);
  update quiz.state set rev = rev + 1;
end $$;
