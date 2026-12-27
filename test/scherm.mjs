// Maakt schermafbeeldingen van de presentatie met twaalf teams en een gelijkspel. Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json();
const m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const N=['De Kalkovens','Team Balkbrug','Oranje Boven','Zonder Poespas','De Lijstduwers','Hardenberg Hard','De Blauwe Brigade','Slagharen United','Moos en de Rest','De Vierde Zetel','Restzetel','Wij van Ruimte voor jou'];
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
await m('reset');const T=[];for(const n of N)T.push((await rpc('quiz_join',{p_name:n})).token);
const steps=(await m('state',{full:true})).steps,at=(k,q)=>steps.find(x=>x.kind===k&&(q==null||x.qid===q)).idx;
for(const [w,h] of [[1920,1080],[1280,800]]){const p=await b.newPage({viewport:{width:w,height:h}});await p.goto(U+'/presentatie');
 const shot=async(n,idx)=>{await m('goto',{idx});await p.waitForTimeout(3200);await p.screenshot({path:`s/scherm-${w}-${n}.png`})};
 await shot('lobby',0);if(w===1920){await m('goto',{idx:at('q',7)});await m('next',{idx:at('q',7),sub:0});for(let i=0;i<12;i++)await rpc('quiz_answer',{p_token:T[i],p_qid:7,p_value:['Ane','Lutten','Rheeze'].slice(0,1+i%3)});
 await m('goto',{idx:at('q',8)});for(let i=0;i<12;i++)await rpc('quiz_answer',{p_token:T[i],p_qid:8,p_value:[String(200+i*50)]})}
 for(const q of [6,7,8,9,10,12,13])await shot('a'+q,at('a',q));await shot('stand',steps.findLast(x=>x.kind==='stand').idx);await shot('gelijk',at('q',99));await shot('eind',at('final'))}
await m('reset');await b.close();
