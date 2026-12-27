// Schermafbeeldingen van de opdrachten op het grote scherm, een telefoon en bij de quizmaster. Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json();
const m=(a='state',g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});await m('reset');
const N=(process.env.N||'De Kalkovens,Zonder Poespas,Moos en de Rest').split(','),T=[];for(const n of N)T.push((await rpc('quiz_join',{p_name:n})).token);
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fout=[];
const mk=async(w,h,u,mob)=>{const p=await(await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob})).newPage();p.on('pageerror',e=>fout.push(e.message));await p.goto(U+u);return p};
const P=await mk(1920,1080,'/presentatie'),M=await mk(1440,860,'/quizmaster#code=test'),A=await mk(390,780,'/#t='+T[0],true);
const steps=(await m('state',{full:true})).steps,at=q=>steps.find(x=>x.kind==='q'&&x.qid===q).idx,ga=q=>m('goto',{idx:at(q)});
const X=process.env.X||'';const shot=async n=>{await P.waitForTimeout(1900);
 const over=await P.evaluate(()=>{const o=document.querySelector('.onder').getBoundingClientRect(),k=document.querySelector('.kop2').getBoundingClientRect();return[...document.querySelectorAll('.mid>*,.kaart,.kaart *,.klok3')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>o.top+4||r.top<k.bottom-4||r.right>1910||r.left<10||e.scrollWidth>e.clientWidth+4&&getComputedStyle(e).display!=='inline'}).map(e=>e.className||e.tagName)});if(over.length)console.log('te groot',n,[...new Set(over)].join());
 await Promise.all([P.screenshot({path:`s/o${X}${n}-p.png`}),M.screenshot({path:`s/o${X}${n}-m.png`}),A.screenshot({path:`s/o${X}${n}-a.png`,fullPage:true})])};
const next=async()=>{const s=await m();return m('next',{idx:s.idx,sub:s.sub})};
await ga(101);await shot('1a');await next();await shot('1b');await next();await shot('1c');for(let i=2;i<N.length*2;i++){await next();if(i%2)await shot('1c'+i)}
let r=await next();await shot('1d');for(const [i,p] of [[0,3],[1,1]])if(r.teams[i])await m('points',{team:r.teams[i].id,qid:101,points:p});await shot('1e');
const V=['Na drie biertjes','Mijn zoekgeschiedenis','Iemand van GroenLinks-PvdA','Doen alsof ik gebeld word'],W=['Ik ga voorop','Mijn zoekgeschiedenis','Een boze inwoner','Doen alsof ik gebeld word'];
await ga(102);await shot('2a');await next();await P.waitForTimeout(1300);for(let i=1;i<5;i++)await A.click(`.keuze[data-i="${i}"] >> nth=1`);await shot('2b');for(const t of T.slice(1))await rpc('quiz_answer',{p_token:t,p_qid:102,p_value:['zelf',...V]});
await next();await shot('2c');for(let i=1;i<5;i++)await A.click(`.keuze[data-i="${i}"] >> nth=${i%2}`);for(const t of T.slice(1))await rpc('quiz_answer',{p_token:t,p_qid:102,p_value:['gok',...W]});await P.waitForTimeout(900);
for(const k of 'defg'){await next();await shot('2'+k)}await next();await shot('2h').catch(()=>{});
await ga(103);await shot('3a');for(let i=0;i<5;i++){await next();await next();if(i===4){await m('prev',{idx:at(103),sub:10});await shot('3b')}}await next();await shot('3c');await P.waitForTimeout(3500);await P.screenshot({path:'s/o3d-p.png'});
await ga(104);await shot('4a');await next();await shot('4b');for(let i=0;i<8;i++){await next();if(i%3===1)await shot('4c'+i)}
console.log('fouten',fout);await m('reset');await b.close();
