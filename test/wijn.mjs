// Kan de wijnronde er ook bij als de quiz al loopt? Speelt tot halverwege ronde 2 en voert dan pas de migratie uit.
import fs from 'fs';import assert from 'assert';
const bron=fs.readFileSync('db.mjs','utf8').replace(",'016_wijnronde'",'');fs.writeFileSync('db_zonder.mjs',bron);
let make;try{({make}=await import('./db_zonder.mjs'))}finally{fs.unlinkSync('db_zonder.mjs')}
const sql=fs.readFileSync('../supabase/migrations/016_wijnronde.sql','utf8');
const db=await make(),als=async(f,...a)=>(await db.query(`select public.${f}(${a.map((_,i)=>'$'+(i+1)).join(',')}) r`,a.map(x=>x!==null&&typeof x==='object'?JSON.stringify(x):x))).rows[0].r;
const m=(a='state',g={})=>als('quiz_master','test',a,g),T=[];for(const n of ['Een','Twee']){T.push((await als('quiz_join',n)).token);await new Promise(r=>setTimeout(r,5))}
let s=await m('state',{full:true});const oud=s.steps,q5=oud.find(x=>x.kind==='q'&&x.qid===5).idx;
await m('goto',{idx:oud.find(x=>x.kind==='q'&&x.qid===1).idx});await als('quiz_answer',T[0],1,['1948']);await m('goto',{idx:q5});
const voor=await m();await db.exec('reset role');await db.exec(sql);await db.exec('set role anon');const na=await m('state',{full:true});
assert.equal(na.idx,voor.idx);assert.deepEqual(na.step.q,voor.step.q);assert.equal(na.step.nr,voor.step.nr);assert.equal(na.teams.length,2);
// Wat al geweest is, blijft hetzelfde
assert.deepEqual(na.steps.filter(x=>x.idx<=q5),oud.filter(x=>x.idx<=q5));
const r=na.steps.filter(x=>x.kind==='round').map(x=>x.title);assert.equal(r[4],'Ronde 5: De wijnproeverij.');assert.equal(r[5],'Ronde 6: VVD-iconen.');assert.equal(r.at(-1),'Ronde 9: Achter de schermen.');
assert.equal(na.steps.length,oud.length+2*na.steps.filter(x=>x.kind==='q'&&x.qid>=36&&x.qid<99).length+3);assert.deepEqual(na.steps.map(x=>x.idx),na.steps.map((_,i)=>i));
const nrs=na.steps.filter(x=>x.kind==='q'&&x.qid<99).map(x=>x.nr);assert.deepEqual(nrs,nrs.map((_,i)=>i+1));
assert.equal((await als('quiz_player',T[0],0)).step.van,nrs.length);
let n=0,z=na;while(z.step.kind!=='final'&&n++<300){const w=await m('next',{idx:z.idx,sub:z.sub});assert(w.idx!==z.idx||w.sub!==z.sub);z=w}assert.equal(z.step.kind,'final');
// Te laat: niets verandert
const db2=await make();await db2.exec('reset role;update quiz.state set idx=60');await assert.rejects(db2.exec(sql));assert.equal((await db2.query('select count(*)::int n from quiz.steps')).rows[0].n,oud.length);
console.log('OK wijnronde');process.exit();
