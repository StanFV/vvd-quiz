// Emoji sturen met één tik, naar de andere telefoons en het grote scherm (s/emoji-*.png). Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p};
const foto=(p,n,f)=>p.screenshot({path:`s/emoji-${n}.png`,fullPage:f});
await m('reset');const T={},L={'De Kalkovens':['erik','berrie','jeanet'],'Oranje Boven':['hannibal','martijn'],'Zonder Poespas':[]};
for(const [n,l] of Object.entries(L)){T[n]=(await rpc('quiz_join',{p_name:n})).token;const team=(await m('state')).teams.find(t=>t.name===n).id;for(const person of l)await rpc('quiz_teams',{p_code:'test',p_action:'assign',p_arg:{person,team}})}
const [S,A,B]=await Promise.all([mk(1920,1080),mk(390,780),mk(390,780)]);await S.goto(U.replace('localhost','vvd-quiz.vercel.localhost')+'/presentatie');await A.goto(`${U}/#t=${T['De Kalkovens']}`);await B.goto(`${U}/#t=${T['Oranje Boven']}`);
await A.waitForSelector('.kopje >> nth=2');await foto(A,'lobby');
const st=await m('state',{full:true}),idx=(k,q)=>st.steps.find(x=>x.kind===k&&(q==null||x.qid===q)).idx,id=n=>st.teams.find(t=>t.name===n).id;
await m('goto',{idx:idx('q',6)});await B.waitForSelector('.getal');await B.waitForTimeout(500);await foto(B,'vraag');
// Eén tik gaat naar het grote scherm en de andere teams, en een ingevuld veld blijft staan
await m('goto',{idx:idx('q',2)});await B.fill('.velden input','Test');await A.click('.stuur');await A.waitForSelector('.opweg');await A.waitForTimeout(450);await foto(A,'sturen');assert.equal(await A.locator('dialog').count(),0);
await Promise.all([B.waitForSelector('.binnen >> text=van De Kalkovens'),S.waitForSelector('.groet >> text=van De Kalkovens')]);await B.waitForTimeout(500);await foto(B,'ontvangen');assert.equal(await B.inputValue('.velden input'),'Test');assert.equal(await A.locator('.binnen').count(),0);
// Tikken wisselt af: elk teamlid en steeds een andere soort. Twee keer snel tikken telt één keer
const gezien=[];A.on('request',r=>r.url().includes('quiz_greet')&&gezien.push(JSON.parse(r.postData())));for(let i=0;i<6;i++){await A.waitForSelector('.stuur[aria-disabled=false]');await A.evaluate(()=>{const k=document.querySelector('.stuur');k.click();k.click()})}
assert.equal(gezien.length,6);assert.equal(new Set(gezien.map(g=>g.p_soort)).size,6);assert.equal(new Set(gezien.map(g=>g.p_person)).size,3);assert(gezien.every((g,i)=>!i||g.p_person!==gezien[i-1].p_person));
await S.waitForSelector('.groet',{state:'detached',timeout:14000});
await rpc('quiz_greet',{p_token:T['Oranje Boven'],p_team:null,p_person:'martijn',p_soort:'snik'});await rpc('quiz_greet',{p_token:T['Zonder Poespas'],p_team:null,p_person:null,p_soort:'hoera'});await S.waitForFunction(()=>document.querySelectorAll('.groet').length===2);await S.waitForTimeout(800);await foto(S,'scherm');
// Op geen enkel scherm komt een emoji over de vraag, het antwoord, de tekst onderin of het logo
const raakt=()=>S.evaluate(()=>{const vak=e=>e.getBoundingClientRect(),d=[...document.querySelectorAll('#doek h1 span,#doek h2,#doek .qr,#doek .mid *,#doek .ronde *,#doek .lob p span,#doek .vloer section,#doek .onder .pt,#doek .onder .teller,#doek .onder .logo')].filter(e=>e.getClientRects().length&&!e.closest('.dansers')).map(e=>[e,vak(e)]);
 return [...document.querySelectorAll('.groet p,.groet .lijf')].flatMap(g=>{const r=vak(g);return d.filter(([,q])=>q.left<r.right-2&&q.right>r.left+2&&q.top<r.bottom-2&&q.bottom>r.top+2).map(([e])=>e.tagName+'.'+(e.className?.baseVal??e.className)+' '+e.textContent.slice(0,30))})});
const D=+(process.env.DEEL||0);
for(const x of st.steps.filter((x,i)=>!D||i%2===D-1).filter((x,i)=>['q','a','lobby','round','stand'].includes(x.kind))){if(x.qid===7&&x.kind==='q')continue;await m('goto',{idx:x.idx});await S.waitForTimeout(1150);await Promise.all(Object.entries(T).map(([n,t],i)=>rpc('quiz_greet',{p_token:t,p_team:null,p_person:null,p_soort:['kom','hoera','proost'][i]})));await S.waitForSelector('.groet');await S.waitForTimeout(900);const r=await raakt();if(r.length)fouten.push(`${x.kind} ${x.qid??''}: ${r.join(' | ')}`);if(['lobby','round'].includes(x.kind)&&x.idx<2||[6,8,10,13].includes(x.qid))await foto(S,`plek-${x.kind}${x.qid??''}`)}
// Alle soorten naast elkaar
await A.evaluate(async()=>{const {poppetje,GROET}=await import('/poppetje.js');document.body.insertAdjacentHTML('beforeend',`<div id="alle" style="position:fixed;inset:0;z-index:99;background:#ff6400;display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:30px">${Object.keys(GROET).map((k,i)=>poppetje({id:'berrie',name:'Berrie',photo:true},i,true,k)).join('')}</div>`)});await A.waitForTimeout(900);await foto(A,'alle');await A.evaluate(()=>document.querySelector('#alle').remove());
// Tijdens de klok is de knop weg
await m('goto',{idx:idx('q',7)});await m('next',{idx:idx('q',7),sub:0});await A.waitForSelector('.stuur',{state:'hidden'});
// Winnaar van de ronde bij de tussenstand en de start van de volgende ronde. Geen punten van een ander team
await m('points',{team:id('Oranje Boven'),qid:3,points:3});await m('points',{team:id('De Kalkovens'),qid:4,points:2});const t=idx('stand');await m('goto',{idx:t});await A.waitForSelector('text=grote scherm!');assert(!await A.locator('.winst1').count());
for(let sub=0;sub<3;sub++)await m('next',{idx:t,sub});await A.waitForSelector('.winst1 >> text=Oranje Boven wint ronde 1!');assert.equal(await A.locator('.stand li').count(),1);await B.waitForSelector('text=Jullie winnen ronde 1!');await S.waitForSelector('text=Oranje Boven wint ronde 1 met 3 punten');await S.waitForTimeout(1500);await Promise.all([foto(A,'stand',true),foto(S,'stand-scherm')]);
await m('goto',{idx:t+1});await A.waitForSelector('h1 >> text=Ronde 2');await A.waitForSelector('.winst1 .dansers');await A.waitForTimeout(700);await foto(A,'ronde2');
console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();
