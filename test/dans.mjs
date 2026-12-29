// Speelt aanmelden en indelen door de quizmaster na en maakt schermafbeeldingen (s/dans-*.png). Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p};
await m('reset');const [S,A,B,Q]=await Promise.all([mk(1920,1080),mk(390,780),mk(390,780),mk(1440,860)]);
const T=n=>Q.locator('.teams>.team').filter({has:Q.locator('.naam',{hasText:n})});
const foto=(p,n,f)=>p.screenshot({path:`s/dans-${n}.png`,fullPage:f});
await S.goto(U+'/presentatie');
for(const [p,n] of [[A,'De Kalkovens'],[B,'Oranje Boven']]){await p.goto(U);await p.fill('[name=n]',n);if(p===A)await foto(A,'aanmelden',true);await p.click('.knop');await p.waitForSelector('text=De quizmaster deelt de teams zo in')}
await A.waitForSelector('.rivalen >> text=Oranje Boven');await foto(A,'wachten',true);
await Q.goto(U+'/quizmaster');await Q.fill('input','test');await Q.click('.knop');await Q.click('[data-indeling]');
await Q.fill('[data-nieuw=team] input','De Lijstduwers');await Q.click('[data-nieuw=team] button');await Q.waitForSelector('.teams .naam >> text=De Lijstduwers');
for(const [n,l] of [['De Kalkovens',['erik','berrie','jeanet']],['Oranje Boven',['hannibal','martijn','ruben']],['De Lijstduwers',['bert','gea','rien','werner','michel','tjeerd']]])for(const x of l){await T(n).locator('select').selectOption(x);await Q.waitForSelector(`[data-los=${x}]`);await Q.waitForTimeout(100)}
await Q.waitForSelector('dialog >> text=Iedereen zit in een team');
for(const p of [A,B])await p.waitForFunction(()=>document.querySelectorAll('main>.dansers figure').length===3&&document.querySelectorAll('.rivalen figure').length===9);
await foto(Q,'indeling');
// Iemand weghalen en terugzetten, telefooncode en verwijderen met Annuleer: het menu blijft open
await Q.click('[data-los=bert]');await Q.waitForSelector('[data-los=bert]',{state:'detached'});await foto(Q,'los');await T('De Lijstduwers').locator('select').selectOption('bert');await Q.waitForSelector('[data-los=bert]');
await Q.locator('dialog [data-link]').first().click();await Q.waitForSelector('dialog .qr');await Q.click('#nee');await Q.waitForSelector('.teams');
await Q.locator('dialog [data-weg]').first().click();await Q.waitForSelector('#ja');await Q.click('#nee');await Q.waitForSelector('.teams');
// Een team echt verwijderen
await Q.fill('[data-nieuw=team] input','Foutje');await Q.click('[data-nieuw=team] button');await T('Foutje').locator('[data-weg]').click();await Q.click('#ja');await Q.waitForSelector('.teams');await Q.waitForSelector('.teams .naam >> text=Foutje',{state:'detached'});
await Q.click('#nee');
// Slotje
await Q.click('[data-slot]');await Q.waitForSelector('[data-slot][aria-checked=false]');const L=await mk(390,780);await L.goto(U);await L.fill('[name=n]','Te Laat');await L.click('.knop');await L.waitForSelector('text=Aanmelden is gesloten');await foto(L,'dicht',true);await foto(Q,'slot-dicht');
await Q.click('[data-slot]');await Q.waitForSelector('[data-slot][aria-checked=true]');
await S.waitForFunction(()=>document.querySelectorAll('.vloer figure').length===12);await S.waitForTimeout(700);
await Promise.all([foto(Q,'quizmaster'),foto(A,'lobby',true),foto(S,'scherm')]);
const st=await m('state',{full:true}),wint=st.teams.find(t=>t.name==='De Lijstduwers').id;await m('points',{team:wint,qid:2,points:1});await m('goto',{idx:st.last});for(let sub=0;sub<3;sub++)await m('next',{idx:st.last,sub});
await S.waitForSelector('.p1:not(.dicht) figure');await A.waitForSelector('.dansers figure >> nth=4');await S.waitForTimeout(900);await Promise.all([foto(S,'finale'),foto(A,'winnaar',true)]);
console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();
