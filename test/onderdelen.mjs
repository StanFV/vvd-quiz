// Test de keuzelijsten en vensters in VVD-stijl (s/ond-*.png). Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h,t)=>{const p=await(await b.newContext({viewport:{width:w,height:h},hasTouch:!!t,isMobile:!!t})).newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p};
const [Q,A,S]=[await mk(1440,860),await mk(390,780,true),await mk(1280,720)],foto=async(p,n)=>{await p.waitForTimeout(450);await p.screenshot({path:`s/ond-${n}.png`})};
const lijst=p=>p.waitForSelector('.keuslijst:not(.weg)'),dicht=p=>p.waitForSelector('.keuslijst',{state:'detached'}),venster=(p,o)=>p.waitForFunction(o=>document.querySelector('#dlg').open===o,o);
await m('reset');const T=[];for(const n of ['De Kalkovens','Oranje Boven','De Lijstduwers'])T.push((await rpc('quiz_join',{p_name:n})).token);
await Q.goto(U+'/quizmaster');await Q.fill('input','test');await Q.click('.knop');await Q.waitForSelector('.bar .keus');
// Teams samenstellen: kiezen met de muis, venster blijft open, waarde komt in de database
await Q.click('[data-indeling]');await venster(Q,true);await foto(Q,'venster');
await Q.locator('[data-bij] + .keus').nth(1).click();await lijst(Q);await foto(Q,'venster-lijst');await Q.click('.keuslijst >> text=Berrie');
await Q.waitForSelector('[data-los=berrie]');assert((await rpc('quiz_people',{})).find(p=>p.id==='berrie').tname);
// Laagste rij: lijst klapt omhoog of past. Blijft open als er intussen een team bijkomt. Escape sluit eerst alleen de lijst
await Q.locator('[data-bij] + .keus').last().click();await lijst(Q);await rpc('quiz_join',{p_name:'Erbij'});await Q.waitForTimeout(4000);await lijst(Q);await foto(Q,'venster-onder');const r=await Q.locator('.keuslijst').boundingBox();assert(r.y>=0&&r.y+r.height<=860);
await Q.keyboard.press('Escape');await dicht(Q);await venster(Q,true);
await Q.waitForSelector('.teams .naam >> text=Erbij');await Q.click('.sluit');await venster(Q,false);
// Kruisje en klik ernaast bij een vraagvenster
await Q.click('[data-reset]');await venster(Q,true);await foto(Q,'vraag');await Q.click('.sluit');await venster(Q,false);assert.equal((await m('state')).teams.length,4);
await Q.waitForTimeout(350);await Q.click('[data-link]');await venster(Q,true);await Q.mouse.click(15,400);await venster(Q,false);
// Ga naar: met toetsen, pijl naar rechts klikt niet door zolang de lijst open is
await Q.waitForTimeout(350);await Q.click('.bar .keus');await lijst(Q);await foto(Q,'ganaar');await Q.keyboard.press('ArrowRight');await Q.keyboard.press('ArrowDown');await Q.keyboard.press('Enter');await dicht(Q);
await Q.waitForFunction(()=>document.querySelector('.bar .keus').textContent.includes('Ronde 1'));assert.equal((await m('state')).idx,1);
// Loopt mee als de quizmaster doorklikt, en annuleren zet de lijst terug
await Q.click('.vooruit');await Q.waitForFunction(()=>document.querySelector('.bar .keus').textContent.includes('Vraag 1'));
await Q.click('.bar .keus');await lijst(Q);await Q.click('.keuslijst >> text=Einduitslag');await venster(Q,true);assert.match(await Q.textContent('.bar .keus'),/Vraag 1/);await Q.click('.sluit');await venster(Q,false);assert.equal((await m('state')).idx,2);
// Telefoon: vraag 10
const st=(await m('state',{full:true})).steps;await m('goto',{idx:st.find(x=>x.kind==='q'&&x.qid===10).idx});await A.goto(`${U}/#t=${T[0]}`);await A.waitForSelector('.keus');
// Op een telefoon ligt de echte select over de knop, zodat het toestel zijn eigen lijst opent
const raak=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [.05,.5,.95].every(x=>document.elementFromPoint(r.x+r.width*x,r.y+r.height/2).tagName==='SELECT')},s);
assert(await raak(A,'.keus.tik'));await A.locator('select').nth(1).selectOption({index:2});await A.waitForSelector('text=✓ Opgeslagen');
const v=await A.locator('select').nth(1).evaluate(e=>e.value);assert(v);assert.equal((await m('state')).teams.find(t=>t.token===T[0]).value[1],v);await foto(A,'telefoon');assert.equal(await A.evaluate(()=>document.documentElement.scrollWidth),390);
// Beamer: kruisje bij volledig scherm
await S.goto(U+'/presentatie');await S.click('#vol');await S.waitForFunction(()=>document.fullscreenElement);await S.mouse.move(300,300);await S.waitForFunction(()=>document.querySelector('#vol').textContent.includes('Sluit'));await foto(S,'beamer');await S.click('#vol');await S.waitForFunction(()=>!document.fullscreenElement);
// Adresbalk van een telefoon klapt in of uit: de lijst blijft open en bij de knop. Draaien sluit hem
{const T=await mk(440,760);await T.goto(U+'/quizmaster');await T.fill('input','test');await T.click('.knop');await T.waitForSelector('.bar .keus');await T.click('.bar .keus');await lijst(T);
for(const h of [840,700]){await T.setViewportSize({width:440,height:h});await T.waitForTimeout(400);await lijst(T);const l=await T.locator('.keuslijst').boundingBox(),k=await T.locator('.bar .keus').boundingBox();assert(l.y>=0&&l.y+l.height<=k.y);}
await T.setViewportSize({width:840,height:440});await T.waitForSelector('.keuslijst',{state:'detached'});}
{const T=await mk(440,760,true);await T.goto(U+'/quizmaster');await T.fill('input','test');await T.click('.knop');await T.waitForSelector('.bar .keus');await m('goto',{idx:0});await T.waitForFunction(()=>/Aanmelden/.test(document.querySelector('.bar .keus').textContent));
// De quizmaster krijgt ook op een telefoon de VVD-lijst
await T.locator('.bar .keus').tap();await lijst(T);await T.waitForTimeout(1200);await lijst(T);await foto(T,'quizmaster-telefoon');await T.locator('.keuslijst [data-i="1"]').tap();await dicht(T);await T.waitForFunction(()=>/Ronde 1/.test(document.querySelector('.bar .keus').textContent));assert.equal((await m('state')).idx,1);
// Open, meteen weer dicht en ernaast tikken is geen storing
await T.locator('.bar .keus').tap();await T.locator('.bar .keus').tap();await dicht(T);await T.locator('.bar .keus').tap();await lijst(T);await T.touchscreen.tap(220,20);await dicht(T);await T.waitForTimeout(1200);assert.equal(await T.locator('.keus.tik').count(),0);
// In een venster
await T.locator('[data-indeling]').tap();await T.locator('dialog .keus').first().tap();await T.waitForSelector('dialog .keuslijst:not(.weg)');await T.waitForTimeout(600);await T.waitForSelector('dialog .keuslijst:not(.weg)');await T.locator('dialog .keuslijst [data-i="1"]').tap();await dicht(T);await T.waitForTimeout(500);await T.locator('.sluit').tap();await venster(T,false);
// Komt de lijst niet in beeld, dan neemt de lijst van het toestel het over, ook na verversen
await T.addStyleTag({content:'.keuslijst{display:none!important}'});await T.locator('.bar .keus').tap();await T.waitForSelector('.bar .keus.tik');assert(await raak(T,'.bar .keus'));assert(/Ronde 1/.test(await T.textContent('.bar .keus span')));
await T.selectOption('.bar select','2');await T.waitForFunction(()=>/Vraag 1/.test(document.querySelector('.bar .keus span').textContent));await T.reload();await T.waitForSelector('.bar .keus.tik');assert.equal((await m('state')).idx,2);
// Krijgt de knop geen klik, dan ook
await T.evaluate(()=>localStorage.removeItem('keus-toestel'));await T.reload();await T.waitForSelector('.bar .keus:not(.tik)');await T.evaluate(()=>document.querySelector('.bar .keus').addEventListener('click',e=>e.stopImmediatePropagation(),true));await T.evaluate(()=>document.addEventListener('click',e=>e.stopPropagation(),true));await T.locator('.bar .keus').tap();await T.waitForSelector('.bar .keus.tik');}
console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();
