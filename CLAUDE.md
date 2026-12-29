# VVD-quiz

Digitale quiz voor de eindejaarsborrel van de VVD-fractie Hardenberg op **dinsdag 29 december 2026**. Teams spelen op één telefoon per team, de quizmaster klikt door en alle telefoons en het grote scherm lopen vanzelf mee. Schermteksten zijn in het Nederlands.

- Teams: https://vvd-quiz.vercel.app
- Quizmaster: https://vvd-quiz.vercel.app/quizmaster (met code, vraag die aan Stan)
- Presentatie voor de beamer: https://vvd-quiz.vercel.app/presentatie (zonder inlog)

## Let op

- **`main` is de live site.** Een push naar `main` start een productiedeploy op Vercel. Werk op een branch en test lokaal voordat je samenvoegt.
- **Kijk voor elke push naar `main` eerst wat de ander heeft gedaan.** Stan en Arnoud werken hier allebei aan. Doe `git fetch`, lees de nieuwe commits en de open pull requests, bouw daarop voort en test opnieuw na het samenvoegen. Kijk ook welke migraties al live staan. Nooit overschrijven of force pushen.
- **Vercel draait op het Hobby-plan van Stan.** Dat ondersteunt geen samenwerking bij privé-repositories, dus een deploy met commits van iemand anders kan geblokkeerd worden. Controleer na elke push of de deploy echt klaar is. Lukt het niet, overleg met Stan. Verander de auteur van een commit niet om hier omheen te werken.
- **Houd de repository privé.** In `supabase/migrations/002_vragen.sql` staan alle antwoorden, in `public/img` staan foto's van kandidaten.
- **Zet nooit geheimen in de repository:** geen quizmastercode, geen Supabase secret of service_role key. De publishable key in `public/config.js` hoort in de browser en mag er wel staan.
- **Antwoorden horen nooit in `public/`.** Alles daarin kan een speler lezen. De database stuurt een antwoord pas mee als de quizmaster het toont.
- **Test nooit op de live database tijdens de quiz.** Lokaal testen gebruikt een eigen database in het geheugen.
- Zet geen "Co-Authored-By" of andere vermelding van Claude in commits of pull requests.

## Opbouw

Geen framework en geen buildstap: gewone HTML, CSS en JavaScript-modules. Vercel publiceert de map `public` (zie `vercel.json`).

| Bestand | Wat het doet |
|---|---|
| `public/index.html`, `public/speler.js` | Portaal voor teams. Toont bewust alleen "Vraag 6" en de invulvelden, nooit de vraag zelf, foto's of hints. Die staan op het grote scherm |
| `public/quizmaster.html`, `public/quizmaster.js` | Portaal voor de quizmaster |
| `public/presentatie.html`, `.js`, `.css` | Groot scherm. Vast doek van 1920 x 1080 dat meeschaalt |
| `public/common.js` | Gedeeld: API-aanroep, pijl, logo, confetti, antwoorden, stand |
| `public/style.css` | Alle opmaak |
| `public/config.js` | Supabase-URL en publishable key |
| `public/qrcode.mjs` | Bibliotheek qrcode-generator, niet aanpassen |
| `supabase/migrations/001_schema.sql` | Tabellen en functies |
| `supabase/migrations/002_vragen.sql` | Vragen, antwoorden en volgorde. **Gegenereerd** door `test/seed.py` |
| `supabase/migrations/003_presentatie.sql` | Functie voor de presentatie |
| `supabase/migrations/004_raden_per_hint.sql` | Vervangt `quiz_answer` en `quiz_screen` |
| `supabase/migrations/005_deelnemers.sql` | Deelnemers en teamindeling |
| `public/poppetje.js` | Dansende poppetjes met foto als hoofd, en de emoji met iets erbij (`GROET`) |
| `public/img/hoofd/` | Uitgeknipte hoofden, gemaakt met `test/hoofden.py` |
| `supabase/migrations/006_onthulling.sql` | Stand plek voor plek onthullen en overzicht per ronde. Vervangt `quiz_player`, `quiz_master` en `quiz_screen` |
| `supabase/migrations/007_quizmaster_deelt_in.sql` | Teams kiezen niet meer zelf hun leden, alleen de quizmaster deelt in |
| `supabase/migrations/008_aanmelden_slot.sql` | Slotje: aanmelden open of dicht (`quiz.state.open`). Vervangt `quiz_join` en `quiz_teams` |
| `supabase/migrations/009_groeten_en_rondewinst.sql` | Emoji sturen, winnaar van de ronde. Vervangt `quiz_player` en `quiz_screen` |
| `supabase/migrations/010_groet_naar_iedereen.sql` | Een emoji zonder `p_team` gaat naar het grote scherm en alle andere teams |
| `supabase/migrations/011_opdrachten.sql` | Vier opdrachten voor de tussenstand van ronde 2 t/m 5. Verschuift `quiz.steps`, dus alleen uitvoeren als er geen quiz loopt. Vervangt `quiz_answer`, `quiz_player`, `quiz_master` en `quiz_screen` |
| `supabase/migrations/012_vvd_iconen.sql` | Ronde 5 met tien vragen en fragmenten. Verschuift `quiz.steps`, dus alleen uitvoeren na 011 en als er geen quiz loopt. Vervangt `quiz.round_json` en `quiz_master` |
| `supabase/migrations/013_achter_de_schermen.sql` | Ronde 8 met grappen van de campagne, na Het jaar 2026. Verschuift `quiz.steps`, dus alleen uitvoeren na 012 en als er geen quiz loopt |
| `supabase/migrations/014_vragen_uitzetten.sql` | Vragen uitzetten (`quiz.questions.active`). Vervangt `quiz.results`, `quiz.round_json`, `quiz.round_winners` en `quiz_master` |
| `supabase/migrations/015_tjeerd.sql` | Tjeerd als deelnemer |
| `supabase/migrations/016_wijnronde.sql` | Ronde De wijnproeverij, voor VVD-iconen. Kan er ook bij als de quiz al loopt, zolang die nog niet bij VVD-iconen is |
| `public/geluid.js` | Muziek en geluid op het grote scherm, gemaakt in de browser zonder geluidsbestanden |
| `public/onderdelen.js` | Maakt van elke `<select>` vanzelf een VVD-keuzelijst en geeft elke `<dialog>` een kruisje. Schrijf dus gewone HTML. Op telefoons van teams opent het toestel zijn eigen lijst. De quizmaster krijgt ook op een telefoon de VVD-lijst (`data-lijst` in `quizmaster.html`), maar gaat die niet goed open, dan stapt dat toestel vanzelf over op zijn eigen lijst (`nood()`) |
| `test/` | Lokale server en tests |

## Hoe het werkt

Supabase-project `VVD-quiz` (ref `sopxapzhpccdmelcadxi`). Alle tabellen staan in het schema `quiz`, dat niet via de API bereikbaar is. De app gebruikt alleen acht functies in `public`, aangeroepen met `rpc()` uit `common.js`:

- `quiz_join(p_name)` meldt een team aan en geeft een geheim token terug (bewaard in localStorage)
- `quiz_player(p_token, p_rev)` geeft het huidige scherm voor dat team
- `quiz_answer(p_token, p_qid, p_value)` slaat een antwoord op en kijkt het meteen na
- `quiz_master(p_code, p_action, p_arg)` met acties `state`, `next`, `prev`, `goto`, `points`, `remove`, `active`, `reset`
- `quiz_screen(p_rev)` geeft het scherm voor de presentatie. Openbaar en zonder token, dus zet hier nooit iets in wat spelers nog niet mogen zien
- `quiz_greet(p_token, p_team, p_person, p_soort)` stuurt een emoji naar een ander team, of naar het grote scherm en alle andere teams als `p_team` leeg is
- `quiz_people()` geeft alle deelnemers met hun team. Openbaar, dus zonder tokens
- `quiz_teams(p_code, p_action, p_arg)` waarmee alleen de quizmaster deelnemers indeelt, en het aanmelden open of dicht zet, met acties `state`, `open`, `assign`, `team`, `guest`, `unguest`

Deze functies zijn bewust `security definer` en open voor `anon`. Ze controleren zelf het token of de code, waar dat nodig is. De melding daarover in de Supabase-adviezen is dus verwacht.

**Meelopen:** `quiz.state` heeft één rij met de huidige stap (`idx`), de substap (`sub`, voor hints en de klok) en een teller (`rev`). Telefoons en de presentatie vragen elke seconde de stand op. Is `rev` gelijk gebleven, dan krijgen ze een kort antwoord. Verhoog `rev` dus altijd als je `quiz.state` met de hand aanpast.

**Volgorde:** `quiz.steps` heeft 116 stappen: aanmelden, per ronde een titel, de vragen, "Tijd is om", de antwoorden en een tussenstand, en daarna de gelijkspelvraag (`qid` 99) en de einduitslag. De gelijkspelvraag wordt overgeslagen als er één winnaar is.

**Vragen uitzetten:** de quizmaster zet via de knop Vragen losse vragen, opdrachten of een hele ronde uit (`quiz.questions.active`). `quiz.skip()` bepaalt welke schermen vervallen en `quiz.hernummer()` zet de nummers, titels en aantallen in `quiz.steps.pub` opnieuw. Wat al in beeld is geweest, houdt zijn nummer. De keuze blijft staan na Quiz leegmaken. Voeg je zelf een vraag toe, roep dan daarna `quiz.hernummer(0)` aan. Gebruik nooit `idx + 1` voor het volgende scherm.

**Opdrachten:** `qid` 101 t/m 104, met een uitroepteken in de pijl in plaats van een nummer. Bij type `opdracht` (Het schandaal, De hoofdelijke stemming, Hard van horen) geeft de quizmaster zelf de punten. De substappen hangen af van het aantal teams (`quiz.subs()`), en `quiz.beurt()` zegt wie er aan de beurt is. De geheime tekst staat in `ans.items` en gaat wel naar het grote scherm, maar nooit naar een telefoon. Bij type `raden` (Ken je teamgenoot) vult eerst één teamgenoot in (`zelf`), daarna gokt het team (`gok`) en de app telt de punten.

**Vraagnummers:** de speler ziet `nr` en `van` uit `quiz.steps.pub`, niet `qid`. De ronde VVD-iconen heeft `qid` 24 t/m 33 en staat voor Muziek. De wijnproeverij heeft `qid` 36 t/m 39 en staat voor VVD-iconen.

**Fragmenten:** staat er een `v` in `ans.show` (het id van een YouTube-video), dan staat de video op het grote scherm naast het antwoord. Een extra klik van de quizmaster start hem. Het id gaat pas bij het antwoord mee, want de titel van een video kan het antwoord verraden. De quizmaster heeft een link als reserve.

**Grote foto:** staat er een `foto` in `pub` of in `ans.show`, dan staat die groot rechts naast de vraag of het antwoord. Dat werkt niet bij `tf`, want dan vallen de stellingen weg. Geef een foto die het antwoord verraadt een naam die niet te raden is, want `public/img` is openbaar.

**Onthulling:** bij elke tussenstand en de einduitslag klikt de quizmaster plek 3, 2 en 1 los open. Het aantal substappen komt uit `quiz.subs()` en hangt af van het aantal plekken in de top 3 (gedeelde plekken gaan samen open). `quiz.reveal_json()` stuurt teams op een geheime plek niet mee naar telefoons en presentatie, alleen het aantal in `geheim`. De quizmaster ziet alles al.

**Emoji:** één tik op de knop stuurt een poppetje van een eigen teamlid naar iedereen, zonder keuzes. De telefoon wisselt zelf af (`kies()` in `speler.js`). Groeten staan in `quiz.groeten` en gaan ook mee in het korte antwoord, dus `rev` verandert niet. Hooguit één per twee seconden per team en niet tijdens de vraag met de klok. Op het grote scherm komen ze alleen in vrije ruimte, zie `plekken()` in `presentatie.js`. Een nieuwe soort voeg je toe in `quiz_greet` en in `GROET` in `poppetje.js`.

**Spanning:** een telefoon krijgt nooit punten of voortgang van een ander team, tot de einduitslag. Wel wie de ronde won (`quiz.round_winners()`), zodra de tussenstand helemaal is onthuld.

**Geluid:** alleen de presentatie maakt geluid. De browser vraagt daarvoor eerst één klik of toets op die pagina. Toets M zet het geluid aan of uit. Het tempo is gelijk aan de dansjes (120 tellen per minuut).

**Vraagtypen** (`quiz.questions.type`):

| Type | Vragen | Punten |
|---|---|---|
| `text` | 1, 2, 4, 9, 11 t/m 14, 17 t/m 23, 27 t/m 30, 39 | 1 per goed onderdeel |
| `choice`, `tf`, `match`, `numbers` | 5, 15, 25, 26, 31 t/m 33 en 36, 16 en 38, 10, 6 | 1 per goed onderdeel |
| `hint` | 3, 24 | Eén gok per hint. De eerste goede gok telt: 3, 2 of 1 punt |
| `list` | 7 | 60 seconden, 3 punten voor het team met de meeste kernen |
| `opdracht` | 101, 103, 104 | Quizmaster geeft 0 t/m 3 punten |
| `raden` | 102 | 1 per goede gok over een teamgenoot |
| `closest` | 8, 37, 99 | 1 punt voor wie het dichtstbij zit (99 beslist alleen gelijkspel) |

**Nakijken:** per onderdeel staat in `ans.parts` een patroon (`re`) en/of een lijst goede antwoorden (`any`). Hoofdletters, accenten en leestekens tellen niet mee en kleine typfouten mogen. De quizmaster kan punten aanpassen, dat komt in `quiz.overrides`. Het resultaat wordt bij het opslaan bewaard in `quiz.answers.hits`. Verander je later wat goed is, dan worden bestaande antwoorden niet opnieuw nagekeken.

## Lokaal draaien en testen

Nodig: Node 22 of hoger, Python 3 en Chrome of Chromium.

```bash
cd test
npm install
npm run logic     # puntentelling en volgorde
npm run server    # app op http://localhost:4173, quizmastercode "test"
npm run e2e       # speelt de hele quiz met twee telefoons, met de server aan
```

Voor `e2e` eenmalig `npx playwright install chromium`, of zet `CHROME` op het pad van je eigen Chrome. Schermafbeeldingen komen in `test/s`. `npm run dans` test het indelen van de teams en de poppetjes. `npm run stand` test de onthulling en het geluid. `npm run emoji` test het sturen van emoji en de winnaar van de ronde. `npm run vragen` test het uitzetten van vragen. `npm run onderdelen` test de keuzelijsten en vensters. `npm run scherm` bekijkt de presentatie met twaalf teams. `npm run opdrachten` bekijkt de opdrachten met drie teams (`N` is een eigen lijst teamnamen). `npm run iconen` bekijkt de ronde VVD-iconen. `npm run load` meet de snelheid met twaalf teams.

## Iets aanpassen

**Uiterlijk of tekst van de app:** pas `public/` aan, test lokaal en push.

**Een vraag of antwoord:**
1. Pas `test/seed.py` aan en draai `npm run seed`. Dat schrijft `002_vragen.sql` opnieuw.
2. Draai `npm run logic` en werk zo nodig de antwoorden in `test/logic.mjs` bij. Het totaal hoort 47 punten te zijn, zonder de opdrachten en de VVD-iconen (12 punten) en de wijnen (6 punten). Dat controleert `seed.py`.
3. Een push verandert **de live database niet**. Werk daar de rij in `quiz.questions` bij (`pub` en `ans`), alleen als er geen quiz loopt.

**Een deelnemer of foto:** knip het hoofd uit met `python3 hoofden.py naam=foto.jpg` en voeg in een nieuwe migratie een rij toe aan `quiz.people` (of zet `photo` op `true`). Zonder foto krijgt iemand een hoofd met initialen. De quizmaster kan ook in de app mensen toevoegen.

**De database:** voeg een nieuwe migratie toe (`017_...sql`) en voer die ook uit op het Supabase-project. `test/db.mjs` laadt een vaste lijst bestanden, zet de nieuwe er daar bij.

**De quizmastercode:** zie `README.md`. De code zelf staat alleen als hash in de database.

**Toegang:** GitHub-toegang geeft nog geen toegang tot Supabase of Vercel. Die regelt Stan apart.

## Vormgeving

VVD-huisstijl, gelijk aan de presentatie van de quiz.

- Kleuren: oranje `#ff6400`, blauw `#0a2cca`, wit. Alleen in confetti en als "goed": lichtblauw `#78a5fb` en groen `#73f797`
- Lettertype Aeonik Bold (ingekort tot Latijnse tekens), titels eindigen met een punt
- Elk scherm heeft een thema: `o` oranje, `b` blauw, `w` wit. De antwoorden van een ronde hebben een ander thema dan de vragen
- Kaarten hebben rechte hoeken en een harde schaduw, het vraagnummer staat in de VVD-pijl
- Gebruik geen standaardlijsten of -vensters van de browser, behalve de keuzelijst op telefoons. Elk venster heeft een kruisje
- Geen los label of kopje boven een titel
- Geen lange gedachtestrepen in teksten en geen komma voor "en" in een opsomming
- Het spelersportaal is gemaakt voor een smalle telefoon, het quizmasterportaal voor een laptop achter de schermen (antwoorden zijn daar zichtbaar, dus niet op de beamer) en de presentatie voor een beamer in 16:9
