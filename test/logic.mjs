import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,...a)=>(await db.query(`select public.${f}(${a.map((x,i)=>'$'+(i+1)).join()}) r`,a)).rows[0].r;
const join=rpc.bind(0,'quiz_join'),pl=(t,r=0)=>rpc('quiz_player',t,r),ans=(t,q,v)=>rpc('quiz_answer',t,q,JSON.stringify(v)),m=(a='state',g={})=>rpc('quiz_master','test',a,JSON.stringify(g));
const next=async()=>{const s=await m();return m('next',{idx:s.idx,sub:s.sub})};
for(const t of ['questions','answers','state'])await assert.rejects(db.query(`select * from quiz.${t}`));
assert.equal((await rpc('quiz_master','fout','next','{}')).error,'code');
const A=(await join('Oranje')).token,B=(await join('Blauw')).token;assert((await join(' oranje ')).error);assert((await join('x')).error);
assert.equal((await ans(A,1,['1948'])).error,'gesloten');
// De laatste gewone vraag voor de gelijkspelvraag
const LAATSTE=35;
const good={1:['1948'],2:['moos'],3:['Erika Terpstra'],4:['Vincent Karremans','ruben brekelman'],5:['64,1%'],6:['7','4','10','4','2','2','1','3'],7:['ane','Dedemsvaard','slagharen','Slagharen','Assen'],8:['300'],9:['Hanibal Guichelaar'],10:['Ane','Balkbrug','Slagharen','Lutten'],11:['Tjeerd','Berrie Lamers','Erik Back'],12:['Bert Gelling'],13:['gemeente huis','de kalkovens','brug balkbrug'],14:['tegen hondenpoep','niet blowen','winkels zondag open'],15:['Zonder poespas'],16:['Waar','Niet waar','Waar','Niet waar'],17:['Bulgarije'],18:['Moet dat nou'],19:['Joleen'],20:['Jens van t Wout'],21:['Maroko'],22:['gouden helm'],23:['koelte kaart'],24:['Verdonk'],25:['ego'],26:['PSV'],27:['doe zélf eens normaal'],28:['wilders'],29:['Den Uijl'],30:['bij Putin'],31:['Koffie'],32:['Indonesisch'],33:['Een appel'],34:['het electriciteitsnet'],35:['Ja, echt'],36:['Meloen met parmaham'],37:['1982'],38:['Niet waar','Waar','Waar'],39:['frankrijk']};
const bad={3:['Neelie Kroes'],7:['Ane'],8:['400'],10:['Lutten','Ane','Ane','Ane'],16:['Niet waar','Niet waar',null,null],2:['koos'],20:["van 't Wout"]};
let s=await m(),n=0,seen=0;const pts={};
while(s.step.kind!=='final'&&n++<200){
 s=await next();const p=await pl(A);
 if(p.step.kind!=='a')assert(!JSON.stringify(p).includes('"ans"'));
 if(p.step.kind==='q'){const q=p.step.qid;if(q>100)continue;
  if(q===24){if(p.sub===0)assert((await ans(A,24,good[24])).ok);continue}if(p.step.q.type==='hint'){assert.equal(p.step.q.hints.length,p.sub+1);if(p.sub===0)await ans(B,3,bad[3]);if(p.sub===1){assert((await ans(A,3,good[3])).ok);assert.equal((await ans(A,3,['y'])).error,'al_geraden')}if(p.sub===2){await ans(A,3,['x']);assert.deepEqual((await pl(A)).mine,['',good[3][0],'x']);await ans(B,3,good[3])}continue}
  if(q===7&&p.sub===0){assert.equal((await ans(A,7,['Ane'])).error,'gesloten');continue}
  if(q===7)assert(p.left>55);
  assert(q!==99,'geen gelijkspel verwacht');
  assert((await ans(A,q,good[q])).ok);if(bad[q])assert((await ans(B,q,bad[q])).ok)}
 if(p.step.kind==='a'){pts[p.step.qid]=[p.points,(await pl(B)).points];assert.equal((await ans(A,p.step.qid,['x'])).error,'gesloten')}
 if(p.step.kind==='stand')seen++}
assert.deepEqual(pts[3],[2,1]);console.log(pts,seen,JSON.stringify(s.standings));
const tot=Object.values(pts).reduce((a,b)=>a+b[0],0);console.log('A',tot);assert.equal(s.standings[0].points,tot);
// terug over gelijkspel heen, dubbele tik, handmatig punt
let b=await m('prev',{idx:s.idx,sub:s.sub});assert.equal(b.step.qid,LAATSTE);
let c=await m('next',{idx:s.idx,sub:s.sub});assert.equal(c.idx,b.idx);
const tid=b.teams[1].id;c=await m('points',{team:tid,qid:LAATSTE,points:9});assert.equal(c.teams[1].points,1);assert(c.teams[1].manual);
// gelijkspel
await m('goto',{idx:0});const all=(await m('state',{full:true})).steps;const last=all.findLast(x=>x.kind==='a'&&x.qid===LAATSTE).idx;
await m('goto',{idx:last});const st=(await m()).standings;
for(const x of all.filter(x=>x.kind==='a'&&x.qid<99))for(const t of st)await m('points',{team:t.id,qid:x.qid,points:1});
c=await next();assert.equal(c.step.qid,99);await ans(A,99,['3000']);await ans(B,99,['3.100']);await next();c=await next();console.log(c.step.kind,JSON.stringify(c.standings));assert.equal(c.standings[0].name,'Blauw');
const pr=await pl(A);assert((await pl(A,pr.rev)).same);await m('reset');assert.equal((await pl(A)).error,'no_team');console.log('OK')
