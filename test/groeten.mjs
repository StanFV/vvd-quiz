// Poppetjes sturen, winnaar van de ronde, en geen punten van een ander team op de telefoon
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,...a)=>(await db.query(`select public.${f}(${a.map((x,i)=>'$'+(i+1)).join()}) r`,a)).rows[0].r;
const m=(a='state',g={})=>rpc('quiz_master','test',a,JSON.stringify(g));
const N=['Een','Twee','Drie'],T={},I={};for(const n of N)T[n]=(await rpc('quiz_join',n)).token;
let s=await m('state',{full:true});for(const t of s.teams)I[t.name]=t.id;
for(const [person,n] of [['erik','Een'],['gea','Een'],['bert','Twee']])await rpc('quiz_teams','test','assign',JSON.stringify({person,team:I[n]}));
const speler=(n,rev=0)=>rpc('quiz_player',T[n],rev),groet=(n,naar,p,k='proost')=>rpc('quiz_greet',T[n],I[naar],p,k);
const later=async()=>{await db.exec("reset role;update quiz.groeten set created_at=created_at-interval '3 seconds';set role anon")};
// Sturen: alleen de ontvanger krijgt het, ook als er verder niets verandert
assert.deepEqual(await groet('Een','Twee','gea'),{ok:true});let r=await speler('Twee',(await speler('Twee')).rev);assert(r.same);
assert.equal(r.groeten.length,1);assert.deepEqual([r.groeten[0].team,r.groeten[0].pid,r.groeten[0].soort],['Een','gea','proost']);
for(const n of ['Een','Drie'])assert.deepEqual((await speler(n)).groeten,[]);
assert.deepEqual((await speler('Een')).teams.map(t=>Object.keys(t).join()+t.name),['id,nameTwee','id,nameDrie']);assert(!JSON.stringify(await speler('Een')).includes(T.Twee));
// Te snel, onbekend, naar jezelf, vreemd token
assert((await groet('Een','Drie','gea')).error);await later();assert((await groet('Een','Drie','gea','taart')).error);assert((await groet('Een','Een','gea')).error);
assert.equal((await rpc('quiz_greet','00000000-0000-0000-0000-000000000000',I.Een,null,'hallo')).error,'no_team');
// Iemand van een ander team kan niet, een team zonder leden stuurt zelf
assert((await groet('Een','Drie','bert')).ok);assert.equal((await speler('Drie')).groeten[0].pid,'erik');assert((await groet('Drie','Een','bert')).ok);assert.equal((await speler('Een')).groeten[0].pid,null);
for(let i=0;i<4;i++)await later();assert.deepEqual((await speler('Een')).groeten,[]);
// Naar iedereen: het grote scherm en alle andere teams, ook zonder nieuwe rev
assert((await rpc('quiz_greet',T.Een,null,'gea','cool')).ok);r=await rpc('quiz_screen',(await m()).rev);assert(r.same);assert.deepEqual(r.groeten.map(g=>[g.team,g.pid,g.soort]),[['Een','gea','cool']]);for(const n of N)assert.equal((await speler(n)).groeten.length,n==='Een'?0:1);await later();
// Niet tijdens de klok
const kern=s.steps.find(x=>x.kind==='q'&&x.qid===7).idx;await m('goto',{idx:kern});await m('next',{idx:kern,sub:0});assert((await groet('Een','Twee','gea')).error.includes('klok'));
// Rondewinst: Twee wint ronde 1, Een wint ronde 2 en staat dan ook bovenaan
const punt=(n,qid,points)=>m('points',{team:I[n],qid,points}),st=s.steps.filter(x=>x.kind==='stand').map(x=>x.idx),open=async i=>{await m('goto',{idx:i});for(let k=0;k<3;k++){const x=await m();if(x.sub<x.step.subs){assert(!(await speler('Een')).rondewinst);assert(!(await rpc('quiz_screen',0)).rondewinst);await m('next',{idx:x.idx,sub:x.sub})}}};
await open(st[0]);assert.equal((await speler('Een')).rondewinst,null);assert.equal((await m('next',{idx:st[0],sub:1})).step.kind,'round');assert.equal((await speler('Een')).rondewinst,null);
await punt('Twee',3,3);await punt('Een',4,2);await punt('Een',6,5);await punt('Twee',5,1);
await open(st[0]);r=await speler('Een');assert.deepEqual(r.rondewinst,{n:1,punten:3,teams:[{id:I.Twee,name:'Twee'}]});assert.deepEqual(r.standings.map(t=>t.name),['Een']);
await m('goto',{idx:st[0]+1});assert.equal((await speler('Drie')).rondewinst.teams[0].name,'Twee');assert(!(await rpc('quiz_screen',0)).standings);
await open(st[1]);r=await rpc('quiz_screen',0);assert.deepEqual([r.rondewinst.n,r.rondewinst.punten,r.rondewinst.teams[0].name],[2,5,'Een']);
// Tijdens vragen staat er niets over een ander team in het antwoord, behalve de naam
await m('goto',{idx:st[1]+2});r=await speler('Drie');assert(!r.standings&&!r.rondewinst&&!r.done);
// Gedeeld gewonnen, en bij de einduitslag wel de hele stand
await punt('Een',4,3);await punt('Een',3,1);await m('goto',{idx:st[0]});await punt('Een',3,3);await punt('Een',4,0);await open(st[0]);assert.deepEqual((await speler('Drie')).rondewinst.teams.map(t=>t.name),['Een','Twee']);
await open(s.last);assert.equal((await speler('Drie')).standings.length,3);console.log('OK groeten');
