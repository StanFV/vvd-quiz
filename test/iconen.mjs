// Schermafbeeldingen van de ronde VVD-iconen: vraag en antwoord op het grote scherm, met een telefoon en de quizmaster. Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json();
const m=(a='state',g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});await m('reset');const t=(await rpc('quiz_join',{p_name:'De Kalkovens'})).token;
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fout=[];
const mk=async(w,h,u)=>{const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>fout.push(e.message));await p.goto(U+u);return p};
const P=await mk(1920,1080,'/presentatie'),M=await mk(1440,860,'/quizmaster#code=test'),A=await mk(390,780,'/#t='+t),steps=(await m('state',{full:true})).steps;
for(const s of steps.filter(x=>x.qid>23&&x.qid<99||x.kind==='round')){await m('goto',{idx:s.idx});await P.waitForTimeout(1700);const n=s.kind+(s.qid||s.title.match(/\d/)[0]);
 const over=await P.evaluate(()=>{const o=document.querySelector('.onder').getBoundingClientRect(),k=document.querySelector('.kop2')?.getBoundingClientRect();return[...document.querySelectorAll('.mid>*,.kaart')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>o.top+4||k&&r.top<k.bottom-4||r.right>1910||e.scrollWidth>e.clientWidth+4}).map(e=>e.className||e.tagName)});if(over.length)console.log('te groot',n,over.join());
 await Promise.all([P.screenshot({path:`s/i-${n}-p.png`}),M.screenshot({path:`s/i-${n}-m.png`}),A.screenshot({path:`s/i-${n}-a.png`})]);
 if(s.qid===27&&s.kind==='a'){await m('next',{idx:s.idx,sub:0});await P.waitForTimeout(1500);console.log('film',await P.evaluate(()=>{const f=document.querySelector('.film iframe'),r=f.getBoundingClientRect();return[f.src,Math.round(r.width),Math.round(r.height),f.referrerPolicy].join(' ')}),await M.textContent('.vooruit'));await P.screenshot({path:'s/i-film-p.png'})}}
console.log('fouten',fout);await m('reset');await b.close();
