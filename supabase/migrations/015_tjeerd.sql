-- Tjeerd doet ook mee
insert into quiz.people (id, name, photo) values ('tjeerd', 'Tjeerd Schoemaker', true) on conflict do nothing;
