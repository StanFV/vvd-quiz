// Opdrachten: beurten, klok, geheime teksten, gokken over een teamgenoot en punten van de quizmaster.
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,...a)=>(await db.query(`select public.${f}(${a.map((x,i)=>'$'+(i+1)).join()}) r`,a)).rows[0].r;
const m=(a='state',g={})=>rpc('quiz_master','test',a,JSON.stringify(g)),next=async()=>{const s=await m();return m('next',{idx:s.idx,sub:s.sub})};
// Even wachten, want teams staan op volgorde van aanmelden en binnen dezelfde milliseconde is die gelijk
const T={};for(const n of ['Een','Twee','Drie']){T[n]=(await rpc('quiz_join',n)).token;await new Promise(r=>setTimeout(r,5))}
const speler=n=>rpc('quiz_player',T[n],0),scherm=()=>rpc('quiz_screen',0),geef=(n,q,v)=>rpc('quiz_answer',T[n],q,JSON.stringify(v));
let s=await m('state',{full:true});const at=(k,q)=>s.steps.find(x=>x.kind===k&&x.qid===q).idx,steps=s.steps;
for(const q of [101,102,103,104])assert.equal(steps[at('a',q)+1].kind,'stand');
// Het schandaal: drie teams om de beurt, 90 seconden, en de tekst nooit op een telefoon
await m('goto',{idx:at('q',101)});let r=await m();assert.equal(r.step.subs,6);assert.equal(r.beurt.fase,'uitleg');const teams=[];
for(let i=1;i<=6;i++){r=await next();const p=await scherm(),t=await speler('Een');assert.equal(p.beurt.fase,i%2?'klaar':'bezig');assert(!('tekst' in t.beurt));assert(!JSON.stringify([t,r.step]).includes('items'));
 if(i%2){assert.equal(p.beurt.tekst,null);teams.push(p.beurt.team)}else{assert(p.beurt.tekst.wat&&p.beurt.tekst.waar&&p.beurt.tekst.detail);assert(p.left>88&&p.left<=91);assert(!JSON.stringify(t).includes(p.beurt.tekst.wat))}
 assert.equal(p.beurt.laatste,i>4)}
assert.deepEqual(teams,['Een','Twee','Drie']);assert.equal((await geef('Een',101,['x'])).error,'gesloten');
r=await next();assert.deepEqual([r.step.kind,r.step.qid],['a',101]);await m('points',{team:r.teams[1].id,qid:101,points:9});
assert.deepEqual((await scherm()).winners,[{name:'Twee',points:3}]);assert.equal((await speler('Twee')).points,3);assert.equal((await speler('Een')).points,0);
// Ken je teamgenoot
await m('goto',{idx:at('q',102)});const zelf=['zelf','Ik ga voorop','De fractie-app','Mijn schoonmoeder','Naar de wc'],gok=['gok','Ik ga voorop','Mijn bankrekening','Mijn schoonmoeder',''];
assert.equal((await geef('Een',102,zelf)).error,'gesloten');await next();assert.equal((await geef('Een',102,gok)).error,'gesloten');assert((await geef('Een',102,['zelf'])).error);
assert((await geef('Een',102,zelf)).ok);assert.deepEqual((await speler('Een')).mine,zelf);assert.equal((await scherm()).done,1);
await next();r=await speler('Een');assert(!JSON.stringify(r.mine).includes('Mijn schoonmoeder'));assert.equal((await scherm()).done,0);
assert.equal((await geef('Een',102,zelf)).error,'gesloten');assert((await geef('Een',102,gok)).ok);assert.deepEqual((await speler('Een')).mine,gok);assert.equal((await scherm()).done,0);
r=await next();assert.equal(r.step.kind,'a');let p=await scherm();assert.deepEqual(p.gokken[0],{name:'Een',zelf:'Ik ga voorop',gok:'Ik ga voorop'});assert(!JSON.stringify(p.gokken).includes('schoonmoeder'));
assert.deepEqual((await speler('Een')).hits,[true,false,true,false]);assert.equal((await speler('Een')).points,2);assert.equal((await speler('Twee')).points,0);
for(let i=0;i<3;i++)await next();assert.equal((await scherm()).gokken[0].gok,'');assert.equal((await next()).step.kind,'stand');
r=(await speler('Een')).ronde.at(-1);assert.deepEqual([r.title,r.points],['Ken je teamgenoot.',2]);
// De hoofdelijke stemming: zes vragen met aftellen
await m('goto',{idx:at('q',103)});for(let i=1;i<=12;i++){r=await next();assert.equal(r.beurt.fase,i%2?'vraag':'wijs');if(!(i%2))assert(r.left>3&&r.left<=5)}assert.equal((await next()).step.qid,103);assert.equal((await m()).step.kind,'a');
// Hard van horen: de klok loopt door bij een nieuwe zin, en is de tijd op dan is het volgende team aan de beurt
await m('goto',{idx:at('q',104)});await next();r=await next();assert.equal(r.beurt.goed,0);assert(r.left>58);
await db.exec("reset role;update quiz.state set deadline=deadline-interval '20 seconds';set role anon");const een=r.beurt.tekst;r=await next();assert.equal(r.beurt.goed,1);assert(r.left>30&&r.left<42);assert.notEqual(r.beurt.tekst,een);
await db.exec("reset role;update quiz.state set deadline=now()-interval '1 second';set role anon");r=await next();assert.deepEqual([r.beurt.fase,r.beurt.team],['klaar','Twee']);
for(let i=0;i<8;i++)r=await next();assert.deepEqual([r.beurt.fase,r.beurt.goed],['zin',7]);r=await next();assert.deepEqual([r.beurt.fase,r.beurt.team],['klaar','Drie']);
await next();await db.exec("reset role;update quiz.state set deadline=now()-interval '1 second';set role anon");r=await next();assert.deepEqual([r.step.kind,r.step.qid],['a',104]);
// Zonder teams loopt de quiz gewoon door
await m('reset');await m('goto',{idx:at('q',104)});assert.equal((await next()).step.kind,'a');console.log('OK opdrachten');
