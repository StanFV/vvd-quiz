// Teamindeling: aanmelden met leden, dubbel kiezen, wijzigen en samenstellen door de quizmaster.
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,a={})=>{const k=Object.keys(a);return (await db.query(`select public.${f}(${k.map((n,i)=>`${n}=>$${i+1}`)}) r`,k.map(n=>a[n]))).rows[0].r};
const team=async id=>(await rpc('quiz_people')).find(p=>p.id===id)?.tname;
const b=(p_action,arg={},p_code='test')=>rpc('quiz_teams',{p_code,p_action,p_arg:JSON.stringify(arg)});
await assert.rejects(db.query('select * from quiz.people'));await assert.rejects(db.query(`select quiz.set_members(gen_random_uuid(),'{}')`));
const A=await rpc('quiz_join',{p_name:'Oranje',p_people:['erik','gea']}),B=await rpc('quiz_join',{p_name:'Blauw'});assert(A.token&&B.token);
assert.equal(await team('erik'),'Oranje');assert(!JSON.stringify(await rpc('quiz_people')).includes(A.token));
// Al bezet: foutmelding, en er blijft geen half team achter
assert.match((await rpc('quiz_join',{p_name:'Wit',p_people:['stan','erik']})).error,/Erik/);assert.equal(await team('stan'),null);
assert((await rpc('quiz_join',{p_name:'Wit',p_people:['stan']})).token);
assert((await rpc('quiz_members',{p_token:A.token,p_people:['gea','bert']})).ok);assert.equal(await team('erik'),null);assert.equal(await team('bert'),'Oranje');
assert.match((await rpc('quiz_members',{p_token:B.token,p_people:['bert']})).error,/Bert/);
// Quizmaster
assert.equal((await b('assign',{person:'bert',team:''},'fout')).error,'code');assert.equal(await team('bert'),'Oranje');
const st=await rpc('quiz_master',{p_code:'test'}),blauw=st.teams.find(t=>t.name==='Blauw').id;
await b('assign',{person:'bert',team:blauw});assert.equal(await team('bert'),'Blauw');await b('assign',{person:'bert',team:''});assert.equal(await team('bert'),null);
assert((await b('team',{name:'Groen'})).people);assert((await b('team',{name:'groen'})).error);
let g=(await b('guest',{name:'Partner Een'})).people.at(-1);assert(g.id.startsWith('gast-'));assert((await b('guest',{name:'partner een'})).error);
await b('unguest',{person:'erik'});await b('unguest',{person:g.id});assert.equal((await rpc('quiz_people')).length,13);
// Na de start kan een team zichzelf niet meer wijzigen, de quizmaster nog wel
await rpc('quiz_master',{p_code:'test',p_action:'next',p_arg:'{"idx":0,"sub":0}'});assert((await rpc('quiz_members',{p_token:A.token,p_people:[]})).error);
await b('assign',{person:'erik',team:blauw});assert.equal(await team('erik'),'Blauw');
await rpc('quiz_master',{p_code:'test',p_action:'reset'});assert((await rpc('quiz_people')).every(p=>!p.team));console.log('OK deelnemers');
