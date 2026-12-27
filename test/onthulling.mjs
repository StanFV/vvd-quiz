// Stand plek voor plek onthullen: niemand krijgt een geheime plek te zien. Plus het overzicht per ronde.
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,...a)=>(await db.query(`select public.${f}(${a.map((x,i)=>'$'+(i+1)).join()}) r`,a)).rows[0].r;
const m=(a='state',g={})=>rpc('quiz_master','test',a,JSON.stringify(g)),stap=async a=>{const s=await m();return m(a,{idx:s.idx,sub:s.sub})};
const N=['Een','Twee','Drie','Vier','Vijf'],T={};for(const n of N)T[n]=(await rpc('quiz_join',n)).token;
const scherm=()=>rpc('quiz_screen',0),speler=n=>rpc('quiz_player',T[n],0),namen=r=>r.standings.map(t=>t.name);
let s=await m('state',{full:true});const steps=s.steps,st1=steps.find(x=>x.kind==='stand').idx,eind=steps.at(-1).idx;
const punt=(n,qid,points)=>m('points',{team:s.teams.find(t=>t.name===n).id,qid,points});
await m('goto',{idx:1});await rpc('quiz_answer',T.Een,1,'["1948"]').catch(()=>{});
// Een 5, Twee 3, Drie 2, Vier 2, Vijf 0: gedeelde derde plek
for(const [n,l] of Object.entries({Een:[[3,3],[4,2]],Twee:[[3,3]],Drie:[[4,2]],Vier:[[4,2]]}))for(const [q,p] of l)await punt(n,q,p);
await m('goto',{idx:st1});
for(const [sub,g,wie] of [[0,3,['Vijf']],[1,2,['Drie','Vier','Vijf']],[2,1,['Twee','Drie','Vier','Vijf']],[3,0,['Een','Twee','Drie','Vier','Vijf']]]){
 const p=await scherm(),t=await speler('Een');assert.equal(p.sub,sub);assert.equal(p.geheim,g);assert.equal(p.aantal,5);assert.deepEqual(namen(p),wie);assert.equal(t.geheim,g);assert.deepEqual(namen(t),g?[]:['Een']);assert.equal(!!t.rondewinst,!g);assert.equal(!!p.rondewinst,!g);if(sub===1)assert.deepEqual(namen(await speler('Vier')),['Vier']);
 
 if(g){assert(!JSON.stringify(p).includes('Een'));assert.equal((await m()).step.subs,3)}
 assert.equal((await m()).standings.length,5);if(g)await stap('next')}
// Terug en weer vooruit: de vorige stap van de volgende ronde is de hele stand
s=await stap('next');assert.equal(s.step.kind,'round');s=await stap('prev');assert.deepEqual([s.idx,s.sub],[st1,3]);s=await stap('prev');assert.equal(s.sub,2);assert.equal((await scherm()).geheim,1);
// Overzicht van ronde 1, alleen voor het eigen team en alleen deze ronde
const r=(await speler('Een')).ronde;assert.deepEqual(r.map(q=>q.qid),steps.filter(x=>x.kind==='a'&&x.idx<st1).map(x=>x.qid));assert.equal(r.reduce((a,q)=>a+q.points,0),5);
assert.equal((await speler('Vijf')).ronde.reduce((a,q)=>a+q.points,0),0);assert(!(await scherm()).ronde);
// Einduitslag: ronde 6 zonder gelijkspelvraag, geheim tot het eind
await m('goto',{idx:eind});assert.equal((await scherm()).geheim,3);const e=(await speler('Een')).ronde;assert(e.length&&e.every(q=>q.qid<99&&q.qid>r.at(-1).qid));
for(let i=0;i<5;i++)s=await stap('next');assert.deepEqual([s.idx,s.sub],[eind,3]);assert.equal((await scherm()).geheim,0);
// Iedereen gelijk: één plek om te onthullen. Geen teams: niets
await m('goto',{idx:st1});for(const n of N)for(const q of [1,3,4])await punt(n,q,0);
let p=await scherm();assert.deepEqual([p.geheim,p.standings.length],[1,0]);await stap('next');assert.equal((await scherm()).standings.length,5);
await m('reset');await m('goto',{idx:st1});p=await scherm();assert.deepEqual([p.geheim,p.aantal],[0,0]);assert.equal((await stap('next')).idx,st1+1);console.log('OK onthulling');
