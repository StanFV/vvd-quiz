# VVD-quiz

Digitale quiz met drie portalen die live met elkaar meelopen.

- `/` voor teams (één telefoon per team)
- `/quizmaster` voor de quizmaster, met code
- `/presentatie` voor het grote scherm, loopt vanzelf mee

De app is statisch (map `public`) en draait op Vercel. Vragen, antwoorden en scores staan in Supabase, project `VVD-quiz`, schema `quiz`. De SQL staat in `supabase/migrations`.

Meer uitleg over de opbouw, testen en aanpassen staat in [CLAUDE.md](CLAUDE.md).

De quizmastercode staat alleen als hash in `quiz.state`. Een nieuwe code instellen:

```sql
update quiz.state set code_hash = encode(sha256(convert_to('nieuwe-code', 'UTF8')), 'hex') where id = 1;
```
