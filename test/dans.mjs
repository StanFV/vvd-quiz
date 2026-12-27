// Speelt aanmelden met teamleden na en maakt schermafbeeldingen (s/dans-*.png). Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p};
await m('reset');const [S,A,B,Q]=await Promise.all([mk(1920,1080),mk(390,780),mk(390,780),mk(1440,860)]);
const foto=(p,n,f)=>p.screenshot({path:`s/dans-${n}.png`,fullPage:f});
await S.goto(U+'/presentatie');await A.goto(U);await A.fill('[name=n]','De Kalkovens');
for(const x of ['erik','berrie','jeanet'])await A.click(`[data-lid=${x}]`);assert.equal(await A.inputValue('[name=n]'),'De Kalkovens');await foto(A,'kiezen',true);
await A.click('.knop');await A.waitForSelector('.dansers figure >> nth=2');
await B.goto(U);await B.waitForSelector('[data-lid=erik][disabled]');await B.fill('[name=n]','Oranje Boven');for(const x of ['hannibal','martijn','ruben','bert'])await B.click(`[data-lid=${x}]`);await B.click('.knop');await B.waitForSelector('#wie');
await B.click('#wie');await B.click('[data-lid=bert]');await B.click('.knop');await B.waitForFunction(()=>document.querySelectorAll('.dansers figure').length===3);
await Q.goto(U+'/quizmaster');await Q.fill('input','test');await Q.click('.knop');await Q.click('[data-indeling]');
await Q.fill('[data-nieuw=team] input','De Lijstduwers');await Q.click('[data-nieuw=team] button');await Q.waitForSelector('[data-wie=bert] option >> text=De Lijstduwers',{state:'attached'});
for(const x of ['bert','stan','gea','rien','werner','michel']){await Q.selectOption(`[data-wie=${x}]`,{label:'De Lijstduwers'});await Q.waitForFunction(x=>document.querySelector(`[data-wie=${x}]`).value,x);await Q.waitForTimeout(150)}
await foto(Q,'indeling');await Q.click('#nee');await S.waitForFunction(()=>document.querySelectorAll('.vloer figure').length===12);await S.waitForTimeout(700);
await Promise.all([foto(Q,'quizmaster'),foto(A,'lobby',true),foto(S,'scherm')]);
const st=await m('state',{full:true}),wint=st.teams.find(t=>t.name==='De Lijstduwers').id;await m('points',{team:wint,qid:2,points:1});await m('goto',{idx:st.last});for(let sub=0;sub<3;sub++)await m('next',{idx:st.last,sub});
await S.waitForSelector('.p1:not(.dicht) figure');await A.waitForSelector('.dansers figure >> nth=5');await S.waitForTimeout(900);await Promise.all([foto(S,'finale'),foto(A,'winnaar',true)]);
console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();
