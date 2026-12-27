import {chromium} from 'playwright';
import fs from 'fs';fs.mkdirSync('s',{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});const U=process.env.U||'http://localhost:4173',CODE='test';
const errs=[];const mk=async(w,h,mob)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob,deviceScaleFactor:1});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!m.location().url.includes('youtube')&&errs.push(m.text()));return p};
const M=await mk(1440,860,false),A=await mk(390,780,true),B=await mk(390,780,true),P=await mk(1920,1080,false);await P.goto(U+'/presentatie');
await M.goto(U+'/quizmaster');await M.fill('input','fout');await M.click('.knop');await M.waitForSelector('.fout:not(:empty)');await M.fill('input',CODE);await M.click('.knop');await M.waitForSelector('.qr svg');
let i=0;const shot=async(n)=>{await A.waitForTimeout(500);await Promise.all([M.screenshot({path:`s/m${n}.png`}),P.screenshot({path:`s/p${n}.png`}),A.screenshot({path:`s/a${n}.png`,fullPage:true})])};
await A.goto(U);await A.screenshot({path:'s/join.png'});for(const [p,n] of [[A,'Team Oranje'],[B,'De Kalkovens']]){if(p===B)await p.goto(U);await p.fill('input',n);await p.click('.knop');await p.waitForSelector('text=Jullie doen mee')}
await M.waitForTimeout(1500);await shot('00');
// Zonder klok en opslagmelding, want die veranderen ook als het scherm hetzelfde blijft
const beeld=()=>{const c=document.querySelector('main').cloneNode(true);c.querySelectorAll('#klok,#balk,#status').forEach(e=>e.remove());return c.innerHTML};
let label='',lat=[];
for(let n=1;n<200;n++){
 const before=await A.evaluate(beeld),film=await M.textContent('.vooruit')==='Speel het fragment',opd=film||await A.evaluate(()=>document.querySelector('.vraag .pijl b')?.textContent==='!');const t0=Date.now();await M.click('.vooruit');
 // Bij een opdracht blijft de telefoon vaak gelijk, want alles gebeurt op het grote scherm
 const w=A.waitForFunction(`(${beeld})()!==${JSON.stringify(before)}`,null,{timeout:opd?1500:8000});if(opd)await w.catch(()=>{});else{await w;lat.push(Date.now()-t0)}await M.waitForTimeout(350);
 const type=await A.evaluate(()=>{const q=s=>document.querySelector(s);if(q('#lijst'))return'list';if(q('#raad'))return'hint';if(q('.drie'))return'raden';if(q('.duo'))return'tf';if(q('select[data-i]'))return'match';if(q('[data-d]'))return'num';if(q('.keuze'))return'choice';if(q('.velden input'))return'text';return''});
 const k=String(n).padStart(2,'0');
 if(type==='text')for(const e of await A.$$('.velden input[data-i]'))await e.type('1948',{delay:5});
 if(type==='choice')await A.click('.keuze >> nth=1');
 if(type==='tf')for(let j=0;j<4;j++)await A.click(`.keuze[data-i="${j}"] >> nth=0`);
 if(type==='raden')for(let j=1;j<5;j++)await A.click(`.keuze[data-i="${j}"] >> nth=${j%3}`);
 if(type==='match')for(let j=0;j<4;j++)await A.selectOption(`select[data-i="${j}"]`,'Ane');
 if(type==='num'){for(let j=0;j<7;j++)await A.click('[data-i="0"][data-d="1"]')}
 if(type==='hint'&&1){const g=['Neelie Kroes','Erica Terpstra','Annemarie Jorritsma'][+(await A.textContent('.hint')).match(/Hint (\d)/)[1]-1];await A.fill('#raad input',g);await A.click('#raad .knop');await A.waitForSelector('text=Jullie gok bij hint')}
 if(type==='list'){await A.fill('#lijst input','Slagharen');await A.press('#lijst input','Enter');await A.fill('#lijst input','lutten, Ane');await A.press('#lijst input','Enter')}
 await P.waitForTimeout(600);const over=await P.evaluate(()=>{const d=document.querySelector('#doek'),r=[];const o=d.querySelector('.onder')?.getBoundingClientRect();for(const e of d.querySelectorAll('.mid>*,.kop2 h2,.ronde>*,.lob>*,h1,.kaart,figure,li,strong')){const b=e.getBoundingClientRect();if(b.right>1900||b.bottom>1075||(e.closest('.mid')&&(b.bottom>o.top+4||b.top<(d.querySelector('.kop2,h2')?.getBoundingClientRect().bottom||0)-4)))r.push(e.className||e.tagName)}return r});if(over.length)console.log('te groot',k,[...new Set(over)].join());
 await shot(k);
 // herladen midden in een vraag
 if(type==='choice'&&!label){label='x';await A.reload();await A.waitForSelector('.keuze[aria-pressed=true]')}
 if(await M.$eval('.vooruit',e=>e.style.visibility==='hidden')){i=n;break}
}
const ov=await A.evaluate(()=>document.documentElement.scrollWidth);
console.log('stappen',i,'max vertraging',Math.max(...lat),'gem',Math.round(lat.reduce((a,b)=>a+b)/lat.length),'breedte',ov,'fouten',[...new Set(errs)]);await b.close();
