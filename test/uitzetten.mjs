// Vragen uitzetten: overslaan, nummers, punten en hele rondes.
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,a={})=>{const k=Object.keys(a);return (await db.query(`select public.${f}(${k.map((n,i)=>`${n}=>$${i+1}`)}) r`,k.map(n=>a[n]))).rows[0].r};
const m=(a='state',g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:JSON.stringify(g)}),zet=(active,...qids)=>m('active',{qids,active}),lijst=async()=>(await m('state',{full:true})).steps;
const pub=async()=>{await db.exec('reset role');const r=(await db.query('select idx,pub from quiz.steps order by idx')).rows;await db.exec('set role anon');return JSON.stringify(r)};
const next=async()=>{const s=await m();return m('next',{idx:s.idx,sub:s.sub})};
// Speelt van het huidige scherm tot het eind en onthoudt elk scherm
const loop=async()=>{const uit=[];for(let i=0;i<400;i++){const s=await next();const l=uit.at(-1);if(!l||l.idx!==s.idx)uit.push({idx:s.idx,k:s.step.kind,q:s.step.qid,nr:s.step.nr,van:s.step.van,t:s.step.title,info:s.step.info,n:s.step.n});if(s.step.kind==='final')return uit}throw Error('geen einde')};
const begin=await pub(),alles=await lijst();
// Alles aan en opnieuw nummeren verandert niets aan wat er stond
await m('reset');assert.equal(await pub(),begin);
await rpc('quiz_teams',{p_code:'test',p_action:'state',p_arg:'{}'});const A=(await rpc('quiz_join',{p_name:'Oranje'})).token,B=(await rpc('quiz_join',{p_name:'Blauw'})).token;
// Verkeerde code doet niets
await rpc('quiz_master',{p_code:'fout',p_action:'active',p_arg:'{"qids":[1],"active":false}'});assert.deepEqual((await m()).uit,[]);
// Gelijkspelvraag kan niet uit
await zet(false,99);assert.deepEqual((await m()).uit,[]);
// Losse vraag en een opdracht uit
await zet(false,2,101);let l=await lijst();assert(l.filter(x=>[2,101].includes(x.qid)).every(x=>x.skip));assert.equal(l.find(x=>x.qid===3).nr,2);assert.equal(l.find(x=>x.kind==='round').skip,false);
let p=await loop();assert(!p.some(x=>[2,101].includes(x.q)));const nq=alles.filter(x=>x.kind==='q'&&x.qid<99).length;
assert.deepEqual(p.filter(x=>x.k==='q'&&x.q<99).map(x=>x.nr),Array.from({length:nq-1},(_,i)=>i+1));assert(p.filter(x=>x.nr).every(x=>x.van===nq-1));
assert.equal(p.find(x=>x.k==='round').info,'3 vragen, 6 punten');assert(!/opdracht/.test(p.filter(x=>x.k==='round')[1].info));
// Terug gaat ook langs de goede schermen
let terug=[];for(let s=await m();s.idx;){s=await m('prev',{idx:s.idx,sub:s.sub});terug.push(s.step.qid)}assert(!terug.includes(2)&&!terug.includes(101)&&terug.includes(3));
// Leegmaken onthoudt de keuze, weer aan zet alles terug zoals het was
await m('reset');assert.deepEqual((await m()).uit,[2,101]);await zet(true,2,101);assert.equal(await pub(),begin);
// Hele ronde 3 uit: geen titel, tijd om of tussenstand, en de rondes schuiven op
const ronde=n=>{const r=alles.filter(x=>x.kind==='round'),a=r[n-1].idx,b=r[n]?.idx??1e9;return alles.filter(x=>x.kind==='q'&&x.qid!==99&&x.idx>a&&x.idx<b).map(x=>x.qid)};
await zet(false,...ronde(3));p=await loop();const rs=p.filter(x=>x.k==='round');assert.deepEqual(rs.map(x=>x.n),[1,2,3,4,5,6,7,8]);assert(!rs.some(x=>/kandidaten/.test(x.t)));assert.match(rs[2].t,/^Ronde 3: Ken je eigen/);
assert.deepEqual(p.filter(x=>x.k==='stand').map(x=>x.t),[1,2,3,4,5,6,7].map(n=>`Tussenstand na ronde ${n}.`));await zet(true,...ronde(3));assert((await m()).uit.includes(9));await m('reset');await zet(true,...ronde(3));assert.equal(await pub(),begin);
// Alleen een opdracht over: wel de ronde, geen Tijd is om
await zet(false,...ronde(2).filter(q=>q<99));p=await loop();const i2=p.findIndex(x=>x.k==='round'&&x.n===2);assert.equal(p[i2].info,'Een opdracht');assert.deepEqual(p.slice(i2+1,i2+4).map(x=>x.k),['q','a','stand']);await m('reset');await zet(true,...ronde(2));assert.equal(await pub(),begin);
// Laatste ronde uit: na ronde 7 meteen de einduitslag, met de winnaar van ronde 7
const a2=(await rpc('quiz_join',{p_name:'Een'})).token;await rpc('quiz_join',{p_name:'Twee'});const T=(await m()).teams.find(t=>t.name==='Een').id;
await zet(false,...ronde(9));await m('points',{team:T,qid:23,points:1});p=await loop();assert.deepEqual(p.slice(-2).map(x=>x.k),['a','final']);assert(!p.some(x=>x.t==='Tussenstand na ronde 8.'));
let s=await m();while(s.sub<s.step.subs)s=await next();const e=await rpc('quiz_player',{p_token:a2});assert.equal(e.rondewinst.n,8);assert.equal(e.rondewinst.teams[0].name,'Een');assert.equal(e.ronde.length,ronde(7).length);
await m('reset');await zet(true,...ronde(8));assert.equal(await pub(),begin);
// Tijdens de quiz: vraag in beeld uit gaat door, de punten vervallen, nummers van gestelde vragen blijven
const C=(await rpc('quiz_join',{p_name:'Drie'})).token,D=(await m()).teams[0].id;await next();await next();await m('points',{team:D,qid:1,points:1});await next();assert.equal((await m()).step.qid,2);
s=await zet(false,2);assert.equal(s.step.qid,3);assert.equal(s.step.nr,3);assert.equal((await rpc('quiz_player',{p_token:C})).step.nr,3);
l=await lijst();assert.equal(l.find(x=>x.qid===1).nr,1);
await zet(false,1);l=await lijst();assert.equal(l.find(x=>x.qid===3).nr,3);assert.equal((await rpc('quiz_screen')).step.nr,3);
await m('goto',{idx:11});assert.equal((await m()).standings[0].points,0);await zet(true,1);assert.equal((await m()).standings[0].points,1);
// Een vraag die is overgeslagen voordat iemand hem zag, kan daarna niet meer aan. Straks komende wel
await zet(false,5);await m('goto',{idx:14});await zet(true,5);assert((await m()).uit.includes(5));await zet(false,8);await zet(true,8);assert(!(await m()).uit.includes(8));
// Springen naar een uitgezette vraag komt op het volgende scherm
s=await m('goto',{idx:13});assert.equal(s.step.qid,6);
// Alles uit: van het begin naar het eind zonder vast te lopen
await m('reset');await zet(false,...alles.filter(x=>x.kind==='q').map(x=>x.qid));p=await loop();assert.equal(p.at(-1).k,'final');assert(p.length<4);await m('reset');
await zet(true,...alles.filter(x=>x.kind==='q').map(x=>x.qid));await m('reset');assert.equal(await pub(),begin);console.log('OK uitzetten');
