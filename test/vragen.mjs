// Vragen aan- en uitzetten in het quizmasterportaal (s/vragen-*.png). Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a='state',g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p},foto=async(p,n)=>{await p.waitForTimeout(400);await p.screenshot({path:`s/vragen-${n}.png`})};
await m('reset');await m('active',{qids:(await m()).uit,active:true});const t=(await rpc('quiz_join',{p_name:'Oranje'})).token;await rpc('quiz_join',{p_name:'Blauw'});
const Q=await mk(1440,860),R=await mk(700,900),A=await mk(390,780),S=await mk(1280,720);await A.goto(`${U}/#t=${t}`);await S.goto(U+'/presentatie');
for(const p of [Q,R]){await p.goto(U+'/quizmaster');await p.fill('input','test');await p.click('.knop');await p.waitForSelector('[data-vragen] >> text=Vragen (43)')}
const zet=q=>Q.click(`.vlijst [data-qids="${q}"]`),is=(q,v)=>Q.waitForSelector(`.vlijst [data-qids="${q}"][aria-checked=${v}]:not(:disabled)`);
await Q.click('[data-vragen]');await foto(Q,'open');await zet(2);await is(2,false);await zet(101);await is(101,false);await foto(Q,'uit');
// Hele ronde 3 uit
await Q.locator('.vronde',{hasText:'Ken je kandidaten'}).locator('.schuif').click();await is(9,false);await Q.locator('.vronde',{hasText:'Ken je kandidaten'}).scrollIntoViewIfNeeded();await foto(Q,'ronde');await Q.click('#nee');
// De andere quizmaster ziet het vanzelf, en de keuzelijst laat het weg
await R.waitForSelector('[data-vragen] >> text=Vragen (35 van 43)');await foto(R,'smal');await R.click('[data-vragen]');await foto(R,'smal-open');await R.click('#nee');
await Q.waitForTimeout(400);await Q.click('.bar .keus');const l=await Q.locator('.keuslijst').textContent();assert(!/hond van Dilan|schandaal|Ken je kandidaten/.test(l)&&/Ronde 3: Ken je eigen programma/.test(l));await foto(Q,'lijst');await Q.keyboard.press('Escape');
// Doorklikken: na vraag 1 komt vraag 3, als nummer 2
await Q.waitForTimeout(300);for(const w of ['Ronde 1','Vraag 1','Vraag 2']){await Q.click('.vooruit');await Q.waitForFunction(w=>document.querySelector('.bar .keus').textContent.includes(w),w)}
assert.equal((await m()).step.qid,3);await A.waitForSelector('text=2 van 33');await foto(A,'telefoon');
// Vraag in beeld uitzetten vraagt eerst om bevestiging en gaat dan door
await Q.click('[data-vragen]');await zet(3);await Q.waitForSelector('#ja');await foto(Q,'bevestig');await Q.click('#nee');await is(3,true);await zet(3);await Q.click('#ja');await is(3,false);assert.equal((await m()).step.qid,4);await S.waitForSelector('text=BroMans');
// Vraag 2 is ongezien voorbij en kan niet meer aan
await Q.waitForSelector('.vlijst [data-qids="2"]:disabled');await foto(Q,'voorbij');await Q.click('.sluit');
await m('reset');await m('active',{qids:(await m()).uit,active:true});assert.deepEqual((await m()).uit,[]);console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();
