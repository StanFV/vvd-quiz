// Teamindeling: teams melden zich aan, alleen de quizmaster deelt de deelnemers in.
import {make} from './db.mjs';import assert from 'assert';
const db=await make();const rpc=async(f,a={})=>{const k=Object.keys(a);return (await db.query(`select public.${f}(${k.map((n,i)=>`${n}=>$${i+1}`)}) r`,k.map(n=>a[n]))).rows[0].r};
const team=async id=>(await rpc('quiz_people')).find(p=>p.id===id)?.tname;
const b=(p_action,arg={},p_code='test')=>rpc('quiz_teams',{p_code,p_action,p_arg:JSON.stringify(arg)});
await assert.rejects(db.query('select * from quiz.people'));
const A=await rpc('quiz_join',{p_name:'Oranje'}),B=await rpc('quiz_join',{p_name:'Blauw'});assert(A.token&&B.token);assert((await rpc('quiz_join',{p_name:' oranje '})).error);
// Een team kan zichzelf niet indelen
await assert.rejects(rpc('quiz_join',{p_name:'Wit',p_people:['erik']}));await assert.rejects(rpc('quiz_members',{p_token:A.token,p_people:['erik']}));
// Quizmaster
const st=await rpc('quiz_master',{p_code:'test'}),id=n=>st.teams.find(t=>t.name===n).id;
assert.equal((await b('assign',{person:'bert',team:id('Oranje')},'fout')).error,'code');assert.equal(await team('bert'),null);
await b('assign',{person:'bert',team:id('Oranje')});assert.equal(await team('bert'),'Oranje');assert(!JSON.stringify(await rpc('quiz_people')).includes(A.token));
await b('assign',{person:'bert',team:id('Blauw')});assert.equal(await team('bert'),'Blauw');await b('assign',{person:'bert',team:''});assert.equal(await team('bert'),null);
assert((await b('team',{name:'Groen'})).people);assert((await b('team',{name:'groen'})).error);
const g=(await b('guest',{name:'Partner Een'})).people.at(-1);assert(g.id.startsWith('gast-'));assert((await b('guest',{name:'partner een'})).error);
await b('unguest',{person:'erik'});await b('unguest',{person:g.id});assert.equal((await rpc('quiz_people')).length,11);
// Ook na de start kan de quizmaster nog schuiven. Een team weg of de quiz leeg: de mensen zijn weer vrij
await rpc('quiz_master',{p_code:'test',p_action:'next',p_arg:'{"idx":0,"sub":0}'});await b('assign',{person:'erik',team:id('Blauw')});assert.equal(await team('erik'),'Blauw');
await rpc('quiz_master',{p_code:'test',p_action:'remove',p_arg:JSON.stringify({team:id('Blauw')})});assert.equal(await team('erik'),null);
await b('assign',{person:'erik',team:id('Oranje')});await rpc('quiz_master',{p_code:'test',p_action:'reset'});assert((await rpc('quiz_people')).every(p=>!p.team));
// Slotje: dicht houdt nieuwe teams tegen, wie al meedoet en de quizmaster zelf gaan gewoon door
const R=(await rpc('quiz_join',{p_name:'Rood'})).token;assert.equal((await b('open',{open:false},'fout')).error,'code');assert.equal((await b('state')).open,true);
assert.equal((await b('open',{open:false})).open,false);assert.match((await rpc('quiz_join',{p_name:'Te Laat'})).error,/gesloten/);
assert.equal((await rpc('quiz_player',{p_token:R})).team,'Rood');assert((await b('team',{name:'Via Quizmaster'})).people);
assert.equal((await b('open',{open:true})).open,true);assert((await rpc('quiz_join',{p_name:'Te Laat'})).token);console.log('OK deelnemers');
